const prisma = require('../config/database');

const getVentes = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, commandeId, transporteurId } = req.query;
    const skip = (page - 1) * limit;

    const where = {};

    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }

    if (commandeId) where.commandeId = parseInt(commandeId);
    if (transporteurId) where.transporteurId = parseInt(transporteurId);

    // Role-based filtering
    if (req.user.role === 'TRANSPORTEUR') {
      where.transporteurId = req.user.id;
    }

    const ventes = await prisma.vente.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });

    const total = await prisma.vente.count({ where });

    res.status(200).json({
      ventes,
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

const getVenteById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const vente = await prisma.vente.findUnique({
      where: { id: parseInt(id) },
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });

    if (!vente) {
      return res.status(404).json({ message: 'Vente not found' });
    }

    // Check permissions
    if (req.user.role === 'TRANSPORTEUR' && vente.transporteurId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && vente.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.status(200).json(vente);
  } catch (error) {
    next(error);
  }
};

const createVente = async (req, res, next) => {
  try {
    const { commandeId, ...data } = req.body;

    // Check if commande exists and user has access
    const commande = await prisma.commande.findUnique({ where: { id: parseInt(commandeId) } });
    if (!commande) {
      return res.status(404).json({ message: 'Commande not found' });
    }

    if (req.user.role === 'TRANSPORTEUR' && commande.transporteurId !== req.user.id) {
      return res.status(403).json({ message: 'Cannot add vente to this commande' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Cannot add vente to this commande' });
    }

    const venteData = {
      commandeId: parseInt(commandeId),
      transporteurId: req.user.id,
      ...data
    };

    // Set companyId for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      venteData.companyId = req.user.companyId;
    } else if (!data.companyId) {
      return res.status(400).json({ message: "companyId is required for SUPER_ADMIN" });
    }

    const vente = await prisma.vente.create({
      data: venteData,
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(201).json(vente);
  } catch (error) {
    next(error);
  }
};

const updateVente = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify vente exists
    const existingVente = await prisma.vente.findUnique({
      where: { id: parseInt(id) }
    });

    if (!existingVente) {
      return res.status(404).json({ message: 'Vente not found' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && existingVente.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Prevent non-SUPER_ADMIN from changing companyId
    if (req.user.role !== 'SUPER_ADMIN' && req.body.companyId) {
      return res.status(403).json({ message: 'Cannot change company assignment' });
    }

    const vente = await prisma.vente.update({
      where: { id: parseInt(id) },
      data: req.body,
      include: {
        commande: true,
        transporteur: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(200).json(vente);
  } catch (error) {
    next(error);
  }
};

const deleteVente = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify vente exists
    const existingVente = await prisma.vente.findUnique({
      where: { id: parseInt(id) }
    });

    if (!existingVente) {
      return res.status(404).json({ message: 'Vente not found' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && existingVente.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    await prisma.vente.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Vente deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getVentes, getVenteById, createVente, updateVente, deleteVente };