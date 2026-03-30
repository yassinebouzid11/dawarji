const prisma = require('../config/database');

const getCommandes = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, transporteurId } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    if (status) where.status = status;
    if (transporteurId) where.transporteurId = parseInt(transporteurId);

    // Role-based filtering
    if (req.user.role === 'TRANSPORTEUR') {
      where.transporteurId = req.user.id;
    }

    const commandes = await prisma.commande.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        client: true,
        transporteur: { select: { id: true, name: true, email: true } },
        ventes: true,
        depenses: true,
      },
    });

    const total = await prisma.commande.count({ where });

    res.status(200).json({
      commandes,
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

const getCommandeById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const commande = await prisma.commande.findUnique({
      where: { id: parseInt(id) },
      include: {
        client: true,
        transporteur: { select: { id: true, name: true, email: true } },
        ventes: true,
        depenses: true,
      },
    });

    if (!commande) {
      return res.status(404).json({ message: 'Commande not found' });
    }

    // Check permissions
    if (req.user.role === 'TRANSPORTEUR' && commande.transporteurId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.status(200).json(commande);
  } catch (error) {
    next(error);
  }
};

const createCommande = async (req, res, next) => {
  try {
    const { clientId, transporteurId, ...data } = req.body;

    // Check if user can assign transporteur
    if (req.user.role === 'TRANSPORTEUR') {
      if (transporteurId !== req.user.id) {
        return res.status(403).json({ message: 'Cannot assign to another transporteur' });
      }
    }

    const commande = await prisma.commande.create({
      data: { clientId, transporteurId, ...data },
      include: {
        client: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(201).json(commande);
  } catch (error) {
    next(error);
  }
};

const updateCommande = async (req, res, next) => {
  try {
    const { id } = req.params;
    const commande = await prisma.commande.update({
      where: { id: parseInt(id) },
      data: req.body,
      include: {
        client: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(200).json(commande);
  } catch (error) {
    next(error);
  }
};

const deleteCommande = async (req, res, next) => {
  try {
    const { id } = req.params;
    await prisma.commande.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Commande deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getCommandes, getCommandeById, createCommande, updateCommande, deleteCommande };