const prisma = require('../config/database');
const { log } = require('../services/auditService');
const { accumulate, assertStockDeltas, applyStockDeltas } = require('../utils/stock');
const { dayRange } = require('../utils/dayRange');
const { resolveStaff, notify } = require('../services/notificationService');

// Ventes are immediate deliveries: each line moves on-hand stock into delivered.
const venteLineDelta = (qty, sign) => ({
  quantity         : -sign * qty,
  quantityDelivered: sign * qty,
});

const getVentes = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, userName, clientName, startDate, endDate } = req.query;
    const skip  = (page - 1) * limit;
    const where = {};

    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;
    if (req.user.role === 'TRANSPORTEUR') where.userId = req.user.id;

    if (clientName) where.clientName = { contains: clientName };
    if (userName) where.user = { name: { contains: userName } };

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = dayRange(startDate).start;
      if (endDate)   where.date.lt  = dayRange(endDate).end;
    }

    const [ventes, total] = await Promise.all([
      prisma.vente.findMany({
        where,
        skip    : parseInt(skip),
        take    : parseInt(limit),
        orderBy : { date: 'desc' },
        include : {
          user : { select: { id: true, name: true } },
          venteProduits: { include: { produit: { include: { taxes: true } } } },
        },
      }),
      prisma.vente.count({ where }),
    ]);

    res.status(200).json({
      ventes: ventes.map(v => ({
        ...v,
        date     : v.date?.toLocaleDateString('fr-TN'),
        createdAt: v.createdAt?.toLocaleDateString('fr-TN'),
      })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const getVenteById = async (req, res, next) => {
  try {
    const vente = await prisma.vente.findUnique({
      where  : { id: parseInt(req.params.id) },
      include: {
        user : { select: { id: true, name: true } },
        venteProduits: { include: { produit: { include: { taxes: true } } } },
      },
    });

    if (!vente) return res.status(404).json({ message: 'Vente not found' });
    if (req.user.role === 'TRANSPORTEUR' && vente.userId !== req.user.id)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && vente.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    res.status(200).json(vente);
  } catch (error) { next(error); }
};

const createVente = async (req, res, next) => {
  try {
    const { clientId, clientName, clientAddress, produits, description, date } = req.body;

    if (!produits?.length) return res.status(400).json({ message: 'At least one product is required' });

    const produitIds = produits.map(p => p.produitId);
    const dbProduits = await prisma.produit.findMany({ where: { id: { in: produitIds } }, include: { taxes: true } });
    const priceMap   = new Map(dbProduits.map(p => [p.id, p.unitPrice]));
    const ttcPriceMap = new Map(dbProduits.map(p => [p.id, p.unitPrice * (1 + (p.taxes || []).reduce((sum, tax) => sum + tax.rate, 0) / 100)]));
    for (const item of produits) {
      if (!priceMap.has(item.produitId))
        return res.status(400).json({ message: `Produit ${item.produitId} not found` });
    }
    const lineVente = produits.map(item => ({
      produitId: item.produitId,
      quantity : item.quantity,
      unitPrice: priceMap.get(item.produitId),
      unitPriceTtc: Number(ttcPriceMap.get(item.produitId).toFixed(3)),
    }));
    const totalPrice = parseFloat(
      lineVente.reduce((sum, l) => sum + l.unitPriceTtc * l.quantity, 0).toFixed(3),
    );

    // Resolve the target company.
    let companyId;
    if (req.user.role !== 'SUPER_ADMIN') companyId = req.user.companyId;
    else if (!req.body.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });
    else companyId = req.body.companyId;

 
    let resolvedName    = (clientName ?? '').trim();
    let resolvedAddress = clientAddress ?? null;

    if (clientId) {
      const c = await prisma.client.findUnique({ where: { id: parseInt(clientId) } });
      if (!c || (req.user.role !== 'SUPER_ADMIN' && c.companyId !== companyId))
        return res.status(400).json({ message: 'Invalid client' });
      resolvedName    = c.name;
      resolvedAddress = c.address ?? resolvedAddress;
    } else if (resolvedName) {
      const existing = await prisma.client.findFirst({
        where: { companyId, name: resolvedName },
      });
      if (existing) {
        resolvedName    = existing.name;
        resolvedAddress = existing.address ?? resolvedAddress;
      } else {
        const created = await prisma.client.create({
          data: { companyId, name: resolvedName, address: resolvedAddress },
        });
        resolvedName    = created.name;
        resolvedAddress = created.address ?? null;
      }
    } else {
      return res.status(400).json({ message: 'clientName is required' });
    }

    const venteData = {
      clientName    : resolvedName,
      clientAddress : resolvedAddress,
      userId        : req.user.id,
      companyId,
      totalPrice,
      description   : description ?? null,
      date          : date ? new Date(date) : new Date(),
    };

    const vente = await prisma.$transaction(async (tx) => {
      const deltas = new Map();
      for (const item of produits) accumulate(deltas, item.produitId, venteLineDelta(item.quantity, +1));
      await assertStockDeltas(tx, deltas);

      const v = await tx.vente.create({
        data   : {
          ...venteData,
          venteProduits: { create: lineVente },
        },
        include: {
          user : { select: { id: true, name: true } },
          venteProduits: { include: { produit: { select: { id: true, productName: true } } } },
        },
      });

      await applyStockDeltas(tx, deltas, {
        user : req.user,
        ip   : req.ip,
        cause: { entity: 'Vente', entityId: v.id, op: 'CREATE' },
      });

      return v;
    });

    await log({
      user    : req.user,
      action  : 'CREATE_VENTE',
      entity  : 'Vente',
      entityId: vente.id,
      after   : {
        clientName,
        user    : vente.user.name,
        totalPrice,
        products: lineVente.map(e => ({ produitId: e.produitId, quantity: e.quantity })),
      },
      ip: req.ip,
    });

    {
      const staff = await resolveStaff(vente.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : vente.companyId,
        type        : 'VENTE_CREATED',
        title       : `New direct sale — ${Number(vente.totalPrice).toFixed(3)} DT`,
        body        : `${vente.clientName} · by ${vente.user?.name ?? ''}`.trim(),
        entity      : 'Vente',
        entityId    : vente.id,
      });
    }

    res.status(201).json(vente);
  } catch (error) { next(error); }
};

const updateVente = async (req, res, next) => {
  try {
    const { id } = req.params;
    const vid    = parseInt(id);
    const { clientName, clientAddress, produits, description, date } = req.body;

    const existing = await prisma.vente.findUnique({
      where  : { id: vid },
      include: { venteProduits: true },
    });
    if (!existing) return res.status(404).json({ message: 'Vente not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && req.body.companyId)
      return res.status(403).json({ message: 'Cannot change company assignment' });

    const before     = { clientName: existing.clientName, totalPrice: existing.totalPrice, description: existing.description };
    const updateData = {};
    if (clientName !== undefined)    updateData.clientName    = clientName;
    if (clientAddress !== undefined) updateData.clientAddress = clientAddress;
    if (description !== undefined)   updateData.description   = description;
    if (date !== undefined)          updateData.date          = new Date(date);

    let oldLines = existing.venteProduits.map(l => ({ produitId: l.produitId, quantity: l.quantity }));
    let newLines = oldLines;
    let newLineVente = null;

    if (produits?.length) {
      const produitIds = produits.map(p => p.produitId);
      const dbProduits = await prisma.produit.findMany({ where: { id: { in: produitIds } }, include: { taxes: true } });
      const priceMap   = new Map(dbProduits.map(p => [p.id, p.unitPrice]));
      const ttcPriceMap = new Map(dbProduits.map(p => [p.id, p.unitPrice * (1 + (p.taxes || []).reduce((sum, tax) => sum + tax.rate, 0) / 100)]));
      for (const item of produits) {
        if (!priceMap.has(item.produitId))
          return res.status(400).json({ message: `Produit ${item.produitId} not found` });
      }
      newLineVente = produits.map(item => ({
        produitId: item.produitId,
        quantity : item.quantity,
        unitPrice: priceMap.get(item.produitId),
        unitPriceTtc: Number(ttcPriceMap.get(item.produitId).toFixed(3)),
      }));
      updateData.totalPrice = parseFloat(
        newLineVente.reduce((sum, l) => sum + l.unitPriceTtc * l.quantity, 0).toFixed(3),
      );
      newLines = newLineVente.map(l => ({ produitId: l.produitId, quantity: l.quantity }));
    }

    const vente = await prisma.$transaction(async (tx) => {
      const deltas = new Map();
      for (const l of oldLines) accumulate(deltas, l.produitId, venteLineDelta(l.quantity, -1));
      for (const l of newLines) accumulate(deltas, l.produitId, venteLineDelta(l.quantity, +1));
      await assertStockDeltas(tx, deltas);

      if (newLineVente) {
        updateData.venteProduits = { deleteMany: {}, create: newLineVente };
      }
      const v = await tx.vente.update({
        where  : { id: vid },
        data   : updateData,
        include: {
          user : { select: { id: true, name: true } },
          venteProduits: { include: { produit: { select: { id: true, productName: true } } } },
        },
      });

      await applyStockDeltas(tx, deltas, {
        user : req.user,
        ip   : req.ip,
        cause: { entity: 'Vente', entityId: vid, op: 'UPDATE' },
      });

      return v;
    });

    await log({
      user    : req.user,
      action  : 'UPDATE_VENTE',
      entity  : 'Vente',
      entityId: id,
      before,
      after   : { clientName: vente.clientName, totalPrice: vente.totalPrice, description: vente.description },
      ip      : req.ip,
    });

    {
      const staff = await resolveStaff(vente.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : vente.companyId,
        type        : 'VENTE_UPDATED',
        title       : `Direct sale updated — ${Number(vente.totalPrice).toFixed(3)} DT`,
        body        : `${vente.clientName} · by ${vente.user?.name ?? ''}`.trim(),
        entity      : 'Vente',
        entityId    : vente.id,
      });
    }

    res.status(200).json(vente);
  } catch (error) { next(error); }
};

const deleteVente = async (req, res, next) => {
  try {
    const { id } = req.params;
    const vid    = parseInt(id);
    const existing = await prisma.vente.findUnique({
      where  : { id: vid },
      include: {
        user         : { select: { name: true } },
        venteProduits: true,
      },
    });

    if (!existing) return res.status(404).json({ message: 'Vente not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role === 'TRANSPORTEUR' && existing.userId !== req.user.id)
      return res.status(403).json({ message: 'You can only delete your own sales' });

    await prisma.$transaction(async (tx) => {
      const deltas = new Map();
      for (const l of existing.venteProduits) accumulate(deltas, l.produitId, venteLineDelta(l.quantity, -1));
      await applyStockDeltas(tx, deltas, {
        user : req.user,
        ip   : req.ip,
        cause: { entity: 'Vente', entityId: vid, op: 'DELETE' },
      });
      await tx.vente.delete({ where: { id: vid } });
    });

    await log({
      user    : req.user,
      action  : 'DELETE_VENTE',
      entity  : 'Vente',
      entityId: id,
      before  : {
        clientName: existing.clientName,
        user      : existing.user.name,
        totalPrice: existing.totalPrice,
      },
      ip: req.ip,
    });

    {
      const staff = await resolveStaff(existing.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : existing.companyId,
        type        : 'VENTE_DELETED',
        title       : `Direct sale deleted — ${Number(existing.totalPrice).toFixed(3)} DT`,
        body        : `${existing.clientName} · by ${existing.user?.name ?? ''}`.trim(),
        entity      : 'Vente',
        entityId    : vid,
      });
    }

    res.status(200).json({ message: 'Vente deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getVentes, getVenteById, createVente, updateVente, deleteVente };
