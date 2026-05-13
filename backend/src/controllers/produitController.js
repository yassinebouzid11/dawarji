const prisma = require('../config/database');
const { log } = require('../services/auditService');

const getProduits = async (req, res, next) => {
  try {
    const { page = 1, limit = 5, name } = req.query;
    const skip = (page - 1) * limit;
    const where = {};

    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;
    if (name) where.productName = { contains: name };

    const produits = await prisma.produit.findMany({
      where,
      skip   : parseInt(skip),
      take   : parseInt(limit),
      orderBy: { createdAt: 'desc' },
    });
    const total    = await prisma.produit.count({ where });

    res.status(200).json({
      produits: produits.map(p => ({ ...p, createdAt: p.createdAt?.toLocaleDateString() })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const getProduitById = async (req, res, next) => {
  try {
    const where = { id: parseInt(req.params.id) };
    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;

    const produit = await prisma.produit.findUnique({ where });
    if (!produit) return res.status(404).json({ message: 'Produit not found' });
    res.status(200).json(produit);
  } catch (error) { next(error); }
};

const createProduit = async (req, res, next) => {
  try {
    const produitData = { ...req.body };
    if (req.user.role !== 'SUPER_ADMIN') produitData.companyId = req.user.companyId;
    else if (!produitData.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });

    const produit = await prisma.produit.create({ data: produitData });

    await log({
      user    : req.user,
      action  : 'CREATE_PRODUIT',
      entity  : 'Produit',
      entityId: produit.id,
      after   : { productName: produit.productName, quantity: produit.quantity, unitPrice: produit.unitPrice },
      ip      : req.ip,
    });

    res.status(201).json(produit);
  } catch (error) { next(error); }
};

const updateProduit = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.produit.findUnique({ where: { id: parseInt(id) } });

    if (!existing) return res.status(404).json({ message: 'Produit not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && req.body.companyId)
      return res.status(403).json({ message: 'Cannot change company assignment' });

    const produit = await prisma.produit.update({ where: { id: parseInt(id) }, data: req.body });

    await log({
      user    : req.user,
      action  : 'UPDATE_PRODUIT',
      entity  : 'Produit',
      entityId: id,
      before  : { productName: existing.productName, quantity: existing.quantity, unitPrice: existing.unitPrice },
      after   : { productName: produit.productName,  quantity: produit.quantity,  unitPrice: produit.unitPrice },
      ip      : req.ip,
    });

    res.status(200).json(produit);
  } catch (error) { next(error); }
};

const deleteProduit = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.produit.findUnique({ where: { id: parseInt(id) } });

    if (!existing) return res.status(404).json({ message: 'Produit not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    await prisma.produit.delete({ where: { id: parseInt(id) } });

    await log({
      user    : req.user,
      action  : 'DELETE_PRODUIT',
      entity  : 'Produit',
      entityId: id,
      before  : { productName: existing.productName, quantity: existing.quantity },
      ip      : req.ip,
    });

    res.status(200).json({ message: 'Produit deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getProduits, getProduitById, createProduit, updateProduit, deleteProduit };