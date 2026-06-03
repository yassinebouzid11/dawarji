const prisma = require('../config/database');
const { log } = require('../services/auditService');
const { accumulate, assertStockDeltas, applyStockDeltas } = require('../utils/stock');
const { dayRange, fmtDay } = require('../utils/dayRange');
const { resolveStaff, notify, pushOrder } = require('../services/notificationService');

// Per-line signed delta to apply to the produit counters for a given commande status.
// `sign` is +1 when applying, -1 when reversing.
const lineDelta = (status, qty, sign) => {
  if (status === 'pending' || status === 'in_progress') {
    return { quantityInProgress: sign * qty };
  }
  if (status === 'completed') {
    return { quantity: -sign * qty, quantityDelivered: sign * qty };
  }
  return {}; // cancelled
};

const getCommandes = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, startDate, endDate, clientName, transporteurName } = req.query;
    const skip = (page - 1) * limit;
    const where = {};

    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;
    if (clientName)       where.client      = { name: { contains: clientName } };
    if (transporteurName) where.transporteur = { name: { contains: transporteurName } };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = dayRange(startDate).start;
      if (endDate)   where.date.lt  = dayRange(endDate).end;
    }
    if (req.user.role === 'TRANSPORTEUR') where.transporteurId = req.user.id;

    const commandes = await prisma.commande.findMany({
      where,
      skip   : parseInt(skip),
      take   : parseInt(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        client      : true,
        transporteur: { select: { id: true, name: true, email: true } },
        commandeProduits: { include: { produit: true } },
      },
    });

    const total = await prisma.commande.count({ where });

    res.status(200).json({
      commandes: commandes.map(c => ({
        ...c,
        dateISO: c.date ? fmtDay(c.date) : null,
        date   : c.date?.toLocaleDateString(),
      })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const getCommandeById = async (req, res, next) => {
  try {
    const commande = await prisma.commande.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        client      : true,
        transporteur: { select: { id: true, name: true, email: true } },
        commandeProduits: { include: { produit: true } },
      },
    });

    if (!commande) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role === 'TRANSPORTEUR' && commande.transporteurId !== req.user.id)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    res.status(200).json({
      ...commande,
      dateISO: commande.date ? fmtDay(commande.date) : null,
      date   : commande.date?.toLocaleDateString(),
    });
  } catch (error) { next(error); }
};

const createCommande = async (req, res, next) => {
  try {
    const { clientId, transporteurId, produits, ...data } = req.body;

    if (!clientId || !transporteurId || !produits?.length)
      return res.status(400).json({ message: 'Missing required fields' });

    const produitIds = produits.map(p => p.produitId);
    const dbProduits = await prisma.produit.findMany({ where: { id: { in: produitIds } } });
    const priceMap   = new Map(dbProduits.map(p => [p.id, p.unitPrice]));
    for (const item of produits) {
      if (!priceMap.has(item.produitId))
        return res.status(400).json({ message: `Produit ${item.produitId} not found` });
    }
    const totalPrice = parseFloat(
      produits.reduce((sum, item) => sum + priceMap.get(item.produitId) * item.quantity, 0).toFixed(3),
    );

    const commandeData = { clientId, transporteurId, totalPrice, ...data };
    if (commandeData.date) commandeData.date = new Date(commandeData.date);
    if (req.user.role !== 'SUPER_ADMIN') commandeData.companyId = req.user.companyId;
    else if (!data.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });

    const status = commandeData.status || 'pending';
    if (status === 'completed') commandeData.completedAt = new Date();

    // Payment mode: 'cash' (default, treated as paid in full) or 'credit' (tracked via payments).
    const paymentMode = commandeData.paymentMode === 'credit' ? 'credit' : 'cash';
    commandeData.paymentMode = paymentMode;
    if (paymentMode === 'cash') {
      commandeData.amountPaid = totalPrice;
      commandeData.paidAt     = commandeData.completedAt;
    } else {
      commandeData.amountPaid = 0;
      commandeData.paidAt     = null;
    }

    const commande = await prisma.$transaction(async (tx) => {
      const deltas = new Map();
      for (const item of produits) {
        accumulate(deltas, item.produitId, lineDelta(status, item.quantity, +1));
      }
      await assertStockDeltas(tx, deltas);

      const c = await tx.commande.create({
        data: {
          ...commandeData,
          commandeProduits: {
            create: produits.map(item => ({
              produitId: item.produitId,
              quantity : item.quantity,
              unitPrice: priceMap.get(item.produitId),
            })),
          },
        },
        include: {
          client      : true,
          transporteur: { select: { id: true, name: true, email: true } },
          commandeProduits: { include: { produit: true } },
        },
      });

      await applyStockDeltas(tx, deltas, {
        user : req.user,
        ip   : req.ip,
        cause: { entity: 'Commande', entityId: c.id, status, op: 'CREATE' },
      });

      return c;
    });

    await log({
      user    : req.user,
      action  : 'CREATE_COMMANDE',
      entity  : 'Commande',
      entityId: commande.id,
      after   : {
        client      : commande.client.name,
        transporteur: commande.transporteur.name,
        totalPrice,
        status      : commande.status,
      },
      ip      : req.ip,
    });

    // Live push to the assigned transporteur (mobile) + a stored notification.
    pushOrder(commande.transporteurId, 'order:new', commande);
    if (commande.transporteurId !== req.user.id) {
      await notify({
        recipientIds: [commande.transporteurId],
        companyId   : commande.companyId,
        type        : 'COMMANDE_ASSIGNED',
        title       : `New order #${commande.id} assigned`,
        body        : `${commande.client?.name ?? 'Client'} · ${totalPrice} DT`,
        entity      : 'Commande',
        entityId    : commande.id,
      });
    }

    res.status(201).json(commande);
  } catch (error) { next(error); }
};

const updateCommande = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cid    = parseInt(id);
    const { produits, ...data } = req.body;

    const existing = await prisma.commande.findUnique({
      where  : { id: cid },
      include: { commandeProduits: true },
    });
    if (!existing) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && data.companyId)
      return res.status(403).json({ message: 'Cannot change company assignment' });

    const before     = { status: existing.status, totalPrice: existing.totalPrice, description: existing.description };
    const updateData = { ...data };
    if (updateData.date) updateData.date = new Date(updateData.date);

    const oldStatus = existing.status;
    const newStatus = data.status !== undefined ? data.status : oldStatus;
    const oldLines  = existing.commandeProduits.map(l => ({ produitId: l.produitId, quantity: l.quantity }));
    let   newLines  = oldLines;
    let   priceMap  = null;

    if (produits?.length) {
      const produitIds = produits.map(p => p.produitId);
      const dbProduits = await prisma.produit.findMany({ where: { id: { in: produitIds } } });
      priceMap         = new Map(dbProduits.map(p => [p.id, p.unitPrice]));
      for (const item of produits) {
        if (!priceMap.has(item.produitId))
          return res.status(400).json({ message: `Produit ${item.produitId} not found` });
      }
      updateData.totalPrice = parseFloat(
        produits.reduce((sum, item) => sum + priceMap.get(item.produitId) * item.quantity, 0).toFixed(3),
      );
      newLines = produits.map(p => ({ produitId: p.produitId, quantity: p.quantity }));
    }

    // Track completedAt on status transitions in/out of 'completed'.
    if (oldStatus !== 'completed' && newStatus === 'completed') {
        updateData.completedAt = new Date();
        updateData.paidAt     = new Date();
    } 
    if (oldStatus === 'completed' && newStatus !== 'completed') updateData.completedAt = null;

    // Payment mode changes: keep cash and credit invariants in sync.
    //  - switching to cash → mark paid in full
    //  - switching to credit → reset to unpaid (payments table is the source going forward)
    //  - same mode + totalPrice changed (cash) → bump amountPaid to new total
    //  - same mode (credit) + amountPaid no longer >= total → clear paidAt
    const newMode = data.paymentMode !== undefined
      ? (data.paymentMode === 'credit' ? 'credit' : 'cash')
      : existing.paymentMode;
    updateData.paymentMode = newMode;
    const effTotal = updateData.totalPrice !== undefined ? updateData.totalPrice : existing.totalPrice ?? 0;
    if (existing.paymentMode !== newMode) {
      if (newMode === 'cash') {
        updateData.amountPaid = effTotal;
        updateData.paidAt     = new Date();
      } else {
        updateData.amountPaid = 0;
        updateData.paidAt     = null;
      }
    } else if (newMode === 'cash' && updateData.totalPrice !== undefined) {
      updateData.amountPaid = effTotal;
      updateData.paidAt     = existing.paidAt ?? new Date();
    } else if (newMode === 'credit' && updateData.totalPrice !== undefined) {
      if ((existing.amountPaid ?? 0) < effTotal) updateData.paidAt = null;
    }

    const commande = await prisma.$transaction(async (tx) => {
      const deltas = new Map();
      for (const l of oldLines) accumulate(deltas, l.produitId, lineDelta(oldStatus, l.quantity, -1));
      for (const l of newLines) accumulate(deltas, l.produitId, lineDelta(newStatus, l.quantity, +1));
      await assertStockDeltas(tx, deltas);

      if (produits?.length) {
        await tx.commandeProduit.deleteMany({ where: { commandeId: cid } });
        updateData.commandeProduits = {
          create: produits.map(item => ({
            produitId: item.produitId,
            quantity : item.quantity,
            unitPrice: priceMap.get(item.produitId),
          })),
        };
      }

      const c = await tx.commande.update({
        where  : { id: cid },
        data   : updateData,
        include: {
          client      : true,
          transporteur: { select: { id: true, name: true, email: true } },
          commandeProduits: { include: { produit: true } },
        },
      });

      await applyStockDeltas(tx, deltas, {
        user : req.user,
        ip   : req.ip,
        cause: { entity: 'Commande', entityId: cid, op: 'UPDATE', oldStatus, newStatus },
      });

      return c;
    });

    await log({
      user    : req.user,
      action  : 'UPDATE_COMMANDE',
      entity  : 'Commande',
      entityId: id,
      before,
      after   : { status: commande.status, totalPrice: commande.totalPrice, description: commande.description },
      ip      : req.ip,
    });

    // Notify company staff (manager/répartiteur) on a status change — exclude the actor.
    if (oldStatus !== newStatus) {
      const staff = await resolveStaff(commande.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : commande.companyId,
        type        : 'COMMANDE_STATUS',
        title       : `Order #${commande.id} → ${commande.status}`,
        body        : `${commande.client?.name ?? 'Client'} · ${commande.transporteur?.name ?? ''}`.trim(),
        entity      : 'Commande',
        entityId    : commande.id,
      });
      // Also notify the assigned transporteur — unless he made the change himself.
      if (commande.transporteurId !== req.user.id) {
        await notify({
          recipientIds: [commande.transporteurId],
          companyId   : commande.companyId,
          type        : 'COMMANDE_STATUS',
          title       : `Order #${commande.id} → ${commande.status}`,
          body        : `${commande.client?.name ?? 'Client'}`,
          entity      : 'Commande',
          entityId    : commande.id,
        });
      }
    }
    // Live push so the transporteur's mobile app refreshes.
    pushOrder(commande.transporteurId, 'order:update', commande);

    res.status(200).json(commande);
  } catch (error) { next(error); }
};

const deleteCommande = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cid    = parseInt(id);
    const commande = await prisma.commande.findUnique({
      where  : { id: cid },
      include: {
        client          : { select: { name: true } },
        transporteur    : { select: { name: true } },
        commandeProduits: true,
      },
    });

    if (!commande) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    await prisma.$transaction(async (tx) => {
      const deltas = new Map();
      for (const l of commande.commandeProduits) {
        accumulate(deltas, l.produitId, lineDelta(commande.status, l.quantity, -1));
      }
      await applyStockDeltas(tx, deltas, {
        user : req.user,
        ip   : req.ip,
        cause: { entity: 'Commande', entityId: cid, op: 'DELETE', status: commande.status },
      });
      await tx.commande.delete({ where: { id: cid } });
    });

    await log({
      user    : req.user,
      action  : 'DELETE_COMMANDE',
      entity  : 'Commande',
      entityId: id,
      before  : {
        client      : commande.client.name,
        transporteur: commande.transporteur.name,
        totalPrice  : commande.totalPrice,
        status      : commande.status,
      },
      ip      : req.ip,
    });

    {
      const staff = await resolveStaff(commande.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : commande.companyId,
        type        : 'COMMANDE_DELETED',
        title       : `Order #${cid} deleted`,
        body        : `${commande.client?.name ?? 'Client'} · ${commande.transporteur?.name ?? ''}`.trim(),
        entity      : 'Commande',
        entityId    : cid,
      });
      // Also notify the assigned transporteur — unless he deleted it himself.
      if (commande.transporteurId !== req.user.id) {
        await notify({
          recipientIds: [commande.transporteurId],
          companyId   : commande.companyId,
          type        : 'COMMANDE_DELETED',
          title       : `Order #${cid} deleted`,
          body        : `${commande.client?.name ?? 'Client'}`,
          entity      : 'Commande',
          entityId    : cid,
        });
      }
    }
    pushOrder(commande.transporteurId, 'order:update', { id: cid, status: 'deleted' });

    res.status(200).json({ message: 'Commande deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getCommandes, getCommandeById, createCommande, updateCommande, deleteCommande };
