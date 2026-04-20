const prisma = require('../config/database');

const getProduits = async (req, res, next) => {
  try {
    const { page = 1, limit = 5, name } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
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
    const produit = await prisma.produit.findUnique({
      where: { id: parseInt(id) },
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
    const produit = await prisma.produit.create({ data: req.body });
    res.status(201).json(produit);
  } catch (error) {
    next(error);
  }
};

const updateProduit = async (req, res, next) => {
  try {
    const { id } = req.params;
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
    await prisma.produit.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Produit deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getProduits, getProduitById, createProduit, updateProduit, deleteProduit };