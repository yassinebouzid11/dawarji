const prisma = require('../config/database');
const { log } = require('../services/auditService');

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
      if (startDate) where.date.gte = new Date(new Date(startDate).getTime() - 60 * 60 * 1000);
      if (endDate)   where.date.lt  = new Date(new Date(endDate).getTime() + 24 * 60 * 60 * 1000);
    }

    const [ventes, total] = await Promise.all([
      prisma.vente.findMany({
        where,
        skip    : parseInt(skip),
        take    : parseInt(limit),
        orderBy : { date: 'desc' },
        include : {
          user : { select: { id: true, name: true } },
          venteProduits: { include: { produit: { select: { id: true, productName: true } } } },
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
        venteProduits: { include: { produit: true } },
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
    const { clientName, clientAddress, produits, description, date } = req.body;

    if (!produits?.length) return res.status(400).json({ message: 'At least one product is required' });

    // Fetch product prices and compute total
    let totalPrice = 0;
    const lineVente = [];
    for (const item of produits) {
      const produit = await prisma.produit.findUnique({ where: { id: item.produitId } });
      if (!produit) return res.status(400).json({ message: `Produit ${item.produitId} not found` });
      totalPrice += produit.unitPrice * item.quantity;
      lineVente.push({ produitId: item.produitId, quantity: item.quantity, unitPrice: produit.unitPrice });
    }
    totalPrice = parseFloat(totalPrice.toFixed(3));

    const venteData = {
      clientName,
      clientAddress : clientAddress ?? null,
      userId: req.user.id,
      totalPrice,
      description   : description ?? null,
      date          : date ? new Date(date) : new Date(),
    };
    if (req.user.role !== 'SUPER_ADMIN') venteData.companyId = req.user.companyId;
    else if (!req.body.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });
    else venteData.companyId = req.body.companyId;

    const vente = await prisma.vente.create({
      data   : {
        ...venteData,
        venteProduits: { create: lineVente },
      },
      include: {
        user : { select: { id: true, name: true } },
        venteProduits: { include: { produit: { select: { id: true, productName: true } } } },
      },
    });
 
    await log({
      user    : req.user,
      action  : 'CREATE_VENTE',
      entity  : 'Vente',
      entityId: vente.id,
      after   : {
        clientName,
        user: vente.user.name,
        totalPrice,
        products    : lineVente.map(e => ({ produitId: e.produitId, quantity: e.quantity })),
      },
      ip: req.ip,
    });

    res.status(201).json(vente);
  } catch (error) { next(error); }
};

const updateVente = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { clientName, clientAddress, produits, description, date } = req.body;

    const existing = await prisma.vente.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ message: 'Vente not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && req.body.companyId)
      return res.status(403).json({ message: 'Cannot change company assignment' });

    const before = { clientName: existing.clientName, totalPrice: existing.totalPrice, description: existing.description };
    const updateData = {};
    if (clientName !== undefined)   updateData.clientName    = clientName;
    if (clientAddress !== undefined) updateData.clientAddress = clientAddress;
    if (description !== undefined)  updateData.description   = description;
    if (date !== undefined)         updateData.date          = new Date(date);

    if (produits?.length) {
      let totalPrice = 0;
      const lineVente = [];
      for (const item of produits) {
        const produit = await prisma.produit.findUnique({ where: { id: item.produitId } });
        if (!produit) return res.status(400).json({ message: `Produit ${item.produitId} not found` });
        totalPrice += produit.unitPrice * item.quantity;
        lineVente.push({ produitId: item.produitId, quantity: item.quantity, unitPrice: produit.unitPrice });
      }
      updateData.totalPrice    = parseFloat(totalPrice.toFixed(3));
      updateData.venteProduits = { deleteMany: {}, create: lineVente };
    }

    const vente = await prisma.vente.update({
      where  : { id: parseInt(id) },
      data   : updateData,
      include: {
        user : { select: { id: true, name: true } },
        venteProduits: { include: { produit: { select: { id: true, productName: true } } } },
      },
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

    res.status(200).json(vente);
  } catch (error) { next(error); }
};

const deleteVente = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.vente.findUnique({
      where  : { id: parseInt(id) },
      include: { user: { select: { name: true } } },
    });

    if (!existing) return res.status(404).json({ message: 'Vente not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role === 'TRANSPORTEUR' && existing.userId !== req.user.id)
      return res.status(403).json({ message: 'You can only delete your own sales' });

    await prisma.vente.delete({ where: { id: parseInt(id) } });

    await log({
      user    : req.user,
      action  : 'DELETE_VENTE',
      entity  : 'Vente',
      entityId: id,
      before  : {
        clientName  : existing.clientName,
        user: existing.user.name,
        totalPrice  : existing.totalPrice,
      },
      ip: req.ip,
    });

    res.status(200).json({ message: 'Vente deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getVentes, getVenteById, createVente, updateVente, deleteVente };