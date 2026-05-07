const prisma = require('../config/database');
const { log } = require('../services/auditService');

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
      if (startDate) where.date.gte = new Date(new Date(startDate).getTime() - 60 * 60 * 1000);
      if (endDate)   where.date.lt  = new Date(new Date(endDate).getTime() + 24 * 60 * 60 * 1000);
    }
    if (req.user.role === 'TRANSPORTEUR') where.transporteurId = req.user.id;

    const commandes = await prisma.commande.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        client      : true,
        transporteur: { select: { id: true, name: true, email: true } },
        ventes      : true,
        commandeProduits: { include: { produit: true } },
      },
    });

    const total = await prisma.commande.count({ where });

    res.status(200).json({
      commandes: commandes.map(c => ({ ...c, date: c.date?.toLocaleDateString() })),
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
        ventes      : true,
        commandeProduits: { include: { produit: true } },
      },
    });

    if (!commande) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role === 'TRANSPORTEUR' && commande.transporteurId !== req.user.id)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    res.status(200).json({ ...commande, date: commande.date?.toLocaleDateString() });
  } catch (error) { next(error); }
};

const createCommande = async (req, res, next) => {
  try {
    const { clientId, transporteurId, produits, ...data } = req.body;

    if (!clientId || !transporteurId || !produits?.length)
      return res.status(400).json({ message: 'Missing required fields' });

    let totalPrice = 0;
    for (const item of produits) {
      const produit = await prisma.produit.findUnique({ where: { id: item.produitId } });
      if (!produit) return res.status(400).json({ message: `Produit ${item.produitId} not found` });
      totalPrice += produit.unitPrice * item.quantity;
    }
    totalPrice = parseFloat(totalPrice.toFixed(3));

    const commandeData = { clientId, transporteurId, totalPrice, ...data };
    if (req.user.role !== 'SUPER_ADMIN') commandeData.companyId = req.user.companyId;
    else if (!data.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });

    const commande = await prisma.commande.create({
      data: {
        ...commandeData,
        commandeProduits: {
          create: produits.map(item => ({ produitId: item.produitId, quantity: item.quantity })),
        },
      },
      include: {
        client      : true,
        transporteur: { select: { id: true, name: true, email: true } },
        commandeProduits: { include: { produit: true } },
      },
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

    res.status(201).json(commande);
  } catch (error) { next(error); }
};

const updateCommande = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { produits, ...data } = req.body;

    const existing = await prisma.commande.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && data.companyId)
      return res.status(403).json({ message: 'Cannot change company assignment' });

    const before = { status: existing.status, totalPrice: existing.totalPrice, description: existing.description };
    let updateData = { ...data };

    if (produits) {
      let totalPrice = 0;
      for (const item of produits) {
        const produit = await prisma.produit.findUnique({ where: { id: item.produitId } });
        if (!produit) return res.status(400).json({ message: `Produit ${item.produitId} not found` });
        totalPrice += produit.unitPrice * item.quantity;
      }
      updateData.totalPrice = parseFloat(totalPrice.toFixed(3));
      await prisma.commandeProduit.deleteMany({ where: { commandeId: parseInt(id) } });
      updateData.commandeProduits = {
        create: produits.map(item => ({ produitId: item.produitId, quantity: item.quantity })),
      };
    }

    const commande = await prisma.commande.update({
      where: { id: parseInt(id) },
      data : updateData,
      include: {
        client      : true,
        transporteur: { select: { id: true, name: true, email: true } },
        commandeProduits: { include: { produit: true } },
      },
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

    res.status(200).json(commande);
  } catch (error) { next(error); }
};

const deleteCommande = async (req, res, next) => {
  try {
    const { id } = req.params;
    const commande = await prisma.commande.findUnique({
      where  : { id: parseInt(id) },
      include: {
        client      : { select: { name: true } },
        transporteur: { select: { name: true } },
      },
    });

    if (!commande) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    await prisma.commande.delete({ where: { id: parseInt(id) } });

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

    res.status(200).json({ message: 'Commande deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getCommandes, getCommandeById, createCommande, updateCommande, deleteCommande };