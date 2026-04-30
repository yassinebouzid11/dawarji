const prisma = require('../config/database');

const getProduits = async (req, res, next) => {
  try {
    const { page = 1, limit = 5, name } = req.query;
    const skip = (page - 1) * limit;

    const where = {};

    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }

    if (name) {
      where.productName = {
        contains: name,
      };
    }

    const produits = await prisma.produit.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    const total = await prisma.produit.count({ where });
  
    const formattedProduits = produits.map((produit) => ({
      ...produit,
      createdAt: produit.createdAt ? produit.createdAt.toLocaleDateString() : produit.createdAt,
    }));
    res.status(200).json({
      produits: formattedProduits,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getProduitById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const where = { id: parseInt(id) };

    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }

    const produit = await prisma.produit.findUnique({
      where,
    });

    if (!produit) {
      return res.status(404).json({ message: 'Produit not found' });
    }

    res.status(200).json(produit);
  } catch (error) {
    next(error);
  }
};

const createProduit = async (req, res, next) => {
  try {
    const produitData = { ...req.body };

    // Set companyId for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      produitData.companyId = req.user.companyId;
    } else if (!produitData.companyId) {
      return res.status(400).json({ message: "companyId is required for SUPER_ADMIN" });
    }

    const produit = await prisma.produit.create({ data: produitData });
    res.status(201).json(produit);
  } catch (error) {
    next(error);
  }
};

const updateProduit = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify produit exists
    const existingProduit = await prisma.produit.findUnique({
      where: { id: parseInt(id) }
    });

    if (!existingProduit) {
      return res.status(404).json({ message: 'Produit not found' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && existingProduit.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Prevent non-SUPER_ADMIN from changing companyId
    if (req.user.role !== 'SUPER_ADMIN' && req.body.companyId) {
      return res.status(403).json({ message: 'Cannot change company assignment' });
    }

    const produit = await prisma.produit.update({
      where: { id: parseInt(id) },
      data: req.body,
    });
    res.status(200).json(produit);
  } catch (error) {
    next(error);
  }
};

const deleteProduit = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify produit exists
    const existingProduit = await prisma.produit.findUnique({
      where: { id: parseInt(id) }
    });

    if (!existingProduit) {
      return res.status(404).json({ message: 'Produit not found' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && existingProduit.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    await prisma.produit.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Produit deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getProduits, getProduitById, createProduit, updateProduit, deleteProduit };