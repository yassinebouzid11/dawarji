const prisma = require('../config/database');

const getDepenses = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, commandeId, transporteurId, category } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    if (commandeId) where.commandeId = parseInt(commandeId);
    if (transporteurId) where.transporteurId = parseInt(transporteurId);
    if (category) where.category = category;

    // Role-based filtering
    if (req.user.role === 'TRANSPORTEUR') {
      where.transporteurId = req.user.id;
    }

    const depenses = await prisma.depense.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });

    const total = await prisma.depense.count({ where });

    res.status(200).json({
      depenses,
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

const getDepenseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const depense = await prisma.depense.findUnique({
      where: { id: parseInt(id) },
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });

    if (!depense) {
      return res.status(404).json({ message: 'Depense not found' });
    }

    // Check permissions
    if (req.user.role === 'TRANSPORTEUR' && depense.transporteurId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.status(200).json(depense);
  } catch (error) {
    next(error);
  }
};

const createDepense = async (req, res, next) => {
  try {
    const { commandeId, ...data } = req.body;

    if (commandeId) {
      // Check if commande exists and user has access
      const commande = await prisma.commande.findUnique({ where: { id: parseInt(commandeId) } });
      if (!commande) {
        return res.status(404).json({ message: 'Commande not found' });
      }

      if (req.user.role === 'TRANSPORTEUR' && commande.transporteurId !== req.user.id) {
        return res.status(403).json({ message: 'Cannot add depense to this commande' });
      }
    }

    const depense = await prisma.depense.create({
      data: { commandeId: commandeId ? parseInt(commandeId) : null, transporteurId: req.user.id, ...data },
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(201).json(depense);
  } catch (error) {
    next(error);
  }
};

const updateDepense = async (req, res, next) => {
  try {
    const { id } = req.params;
    const depense = await prisma.depense.update({
      where: { id: parseInt(id) },
      data: req.body,
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(200).json(depense);
  } catch (error) {
    next(error);
  }
};

const deleteDepense = async (req, res, next) => {
  try {
    const { id } = req.params;
    await prisma.depense.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Depense deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDepenses, getDepenseById, createDepense, updateDepense, deleteDepense };