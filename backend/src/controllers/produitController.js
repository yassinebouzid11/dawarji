const prisma = require('../config/database');
const { log } = require('../services/auditService');

const shape = (p) => {
  const taxes = p.taxes || [];
  const taxRate = taxes.reduce((sum, tax) => sum + Number(tax.rate), 0);
  const taxAmount = Number((p.unitPrice * taxRate / 100).toFixed(3));
  return {
  ...p,
  taxRate,
  taxAmount,
  unitPriceTtc: Number((p.unitPrice + taxAmount).toFixed(3)),
  available: Math.max(p.quantity - p.quantityInProgress, 0),
  createdAt: p.createdAt?.toLocaleDateString(),
  };
};

const productInclude = { taxes: { orderBy: { id: 'asc' } } };

const getProduits = async (req, res, next) => {
  try {
    const { page = 1, limit = 5, name } = req.query;
    const skip = (page - 1) * limit;
    const where = {};

    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;
    if (name) where.productName = { contains: name };

    const [produits, total] = await Promise.all([
      prisma.produit.findMany({
        where,
        skip   : parseInt(skip),
        take   : parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: productInclude,
      }),
      prisma.produit.count({ where }),
    ]);

    res.status(200).json({
      produits  : produits.map(shape),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const getProduitById = async (req, res, next) => {
  try {
    const where = { id: parseInt(req.params.id) };
    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;

    const produit = await prisma.produit.findUnique({ where, include: productInclude });
    if (!produit) return res.status(404).json({ message: 'Produit not found' });
    res.status(200).json(shape(produit));
  } catch (error) { next(error); }
};

const createProduit = async (req, res, next) => {
  try {
    const { taxes = [], ...fields } = req.body;
    const produitData = { ...fields };
    // Internal counters cannot be set directly.
    delete produitData.quantityInProgress;
    delete produitData.quantityDelivered;

    if (req.user.role !== 'SUPER_ADMIN') produitData.companyId = req.user.companyId;
    else if (!produitData.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });

    const produit = await prisma.produit.create({
      data: { ...produitData, taxes: { create: taxes } },
      include: productInclude,
    });

    await log({
      user    : req.user,
      action  : 'CREATE_PRODUIT',
      entity  : 'Produit',
      entityId: produit.id,
      after   : { productName: produit.productName, quantity: produit.quantity, unitPrice: produit.unitPrice },
      ip      : req.ip,
    });

    res.status(201).json(shape(produit));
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

    const { taxes, ...fields } = req.body;
    const data = { ...fields };
    // Internal counters are maintained by commande/vente transitions, not by user edits.
    delete data.quantityInProgress;
    delete data.quantityDelivered;

    const produit = await prisma.$transaction(async (tx) => {
      if (taxes !== undefined) {
        await tx.produitTax.deleteMany({ where: { produitId: parseInt(id) } });
        data.taxes = { create: taxes };
      }
      return tx.produit.update({ where: { id: parseInt(id) }, data, include: productInclude });
    });

    await log({
      user    : req.user,
      action  : 'UPDATE_PRODUIT',
      entity  : 'Produit',
      entityId: id,
      before  : { productName: existing.productName, quantity: existing.quantity, unitPrice: existing.unitPrice },
      after   : { productName: produit.productName,  quantity: produit.quantity,  unitPrice: produit.unitPrice },
      ip      : req.ip,
    });

    res.status(200).json(shape(produit));
  } catch (error) { next(error); }
};


const restockProduit = async (req, res, next) => {
  try {
    const { id } = req.params;
    const delta = parseInt(req.body?.delta, 10);
    if (!Number.isInteger(delta) || delta <= 0)
      return res.status(400).json({ message: '`delta` must be a positive integer' });

    const existing = await prisma.produit.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ message: 'Produit not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    const produit = await prisma.produit.update({
      where: { id: parseInt(id) },
      data : { quantity: { increment: delta } },
    });

    await log({
      user    : req.user,
      action  : 'RESTOCK_PRODUIT',
      entity  : 'Produit',
      entityId: id,
      before  : { quantity: existing.quantity },
      after   : { quantity: produit.quantity, added: delta },
      ip      : req.ip,
    });

    res.status(200).json(shape(produit));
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

module.exports = { getProduits, getProduitById, createProduit, updateProduit, restockProduit, deleteProduit };
