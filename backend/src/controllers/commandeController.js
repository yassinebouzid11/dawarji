const prisma = require('../config/database');

const getCommandes = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, startDate, endDate, clientName, transporteurName } = req.query;
    const skip = (page - 1) * limit;
    const where = {};

    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }

    if (clientName) {
      where.client = {
        name: {
          contains: clientName,
        },
      };
    }

    if (transporteurName) {
      where.transporteur = {
        name: {
          contains: transporteurName,
        },
      };
    } 

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        // Include the entire endDate day by setting lt to the next day
        where.date.lt = new Date(new Date(endDate).getTime() + 24 * 60 * 60 * 1000);
      }
    }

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
        commandeProduits: {
          include: {
            produit: true,
          },
        },
      },
    });

    const total = await prisma.commande.count({ where });

    const formattedCommandes = commandes.map((commande) => ({
      ...commande,
      date: commande.date ? commande.date.toLocaleDateString() : commande.date,
    }));

    res.status(200).json({
      commandes: formattedCommandes,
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
        commandeProduits: {
          include: {
            produit: true,
          },
        },
      },
    });

    if (!commande) {
      return res.status(404).json({ message: 'Commande not found' });
    }

    // Check permissions
    if (req.user.role === 'TRANSPORTEUR' && commande.transporteurId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const formattedCommande = {
      ...commande,
      date: commande.date ? commande.date.toLocaleDateString() : commande.date,
    };

    res.status(200).json(formattedCommande);
  } catch (error) {
    next(error);
  }
};

const createCommande = async (req, res, next) => {
  try {
    const { clientId, transporteurId, produits, ...data } = req.body;

    if (!clientId || !transporteurId || !produits || produits.length === 0) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Calculate totalPrice
    let totalPrice = 0;
    for (const item of produits) {
      const produit = await prisma.produit.findUnique({ where: { id: item.produitId } });
      if (!produit) {
        return res.status(400).json({ message: `Produit ${item.produitId} not found` });
      }
      totalPrice += produit.unitPrice * item.quantity;
    }
    // Format to 3 decimal places
    totalPrice = parseFloat(totalPrice.toFixed(3));

    // Set companyId for non-SUPER_ADMIN users
    const commandeData = {
      clientId,
      transporteurId,
      totalPrice,
      ...data
    };

    if (req.user.role !== 'SUPER_ADMIN') {
      commandeData.companyId = req.user.companyId;
    } else if (!data.companyId) {
      return res.status(400).json({ message: "companyId is required for SUPER_ADMIN" });
    }

    const commande = await prisma.commande.create({
      data: {
        ...commandeData,
        commandeProduits: {
          create: produits.map(item => ({
            produitId: item.produitId,
            quantity: item.quantity,
          })),
        },
      },
      include: {
        client: true,
        transporteur: { select: { id: true, name: true, email: true } },
        commandeProduits: {
          include: {
            produit: true,
          },
        },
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
    const { produits, ...data } = req.body;

    // Verify commande exists
    const existingCommande = await prisma.commande.findUnique({
      where: { id: parseInt(id) }
    });

    if (!existingCommande) {
      return res.status(404).json({ message: 'Commande not found' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && existingCommande.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Prevent non-SUPER_ADMIN from changing companyId
    if (req.user.role !== 'SUPER_ADMIN' && data.companyId) {
      return res.status(403).json({ message: 'Cannot change company assignment' });
    }

    let updateData = { ...data };

    if (produits) {
      // Recalculate totalPrice
      let totalPrice = 0;
      for (const item of produits) {
        const produit = await prisma.produit.findUnique({ where: { id: item.produitId } });
        if (!produit) {
          return res.status(400).json({ message: `Produit ${item.produitId} not found` });
        }
        totalPrice += produit.unitPrice * item.quantity;
      }
      // Format to 3 decimal places
      totalPrice = parseFloat(totalPrice.toFixed(3));
      updateData.totalPrice = totalPrice;

      // Delete existing commandeProduits and create new ones
      await prisma.commandeProduit.deleteMany({ where: { commandeId: parseInt(id) } });
      updateData.commandeProduits = {
        create: produits.map(item => ({
          produitId: item.produitId,
          quantity: item.quantity,
        })),
      };
    }

    const commande = await prisma.commande.update({
      where: { id: parseInt(id) },
      data: updateData,
      include: {
        client: true,
        transporteur: { select: { id: true, name: true, email: true } },
        commandeProduits: {
          include: {
            produit: true,
          },
        },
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

    // Verify commande exists and belongs to user's company
    const commande = await prisma.commande.findUnique({
      where: { id: parseInt(id) }
    });

    if (!commande) {
      return res.status(404).json({ message: 'Commande not found' });
    }

    // Check company isolation for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    await prisma.commande.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Commande deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getCommandes, getCommandeById, createCommande, updateCommande, deleteCommande };