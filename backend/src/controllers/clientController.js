const prisma = require('../config/database');

const getClients = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, name } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    
    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }
    
    if (name) {
      where.name = {
        contains: name,
      };
    }
    const clients = await prisma.client.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    console.log('Fetched clients:', clients);
    const total = await prisma.client.count({ where });
    res.status(200).json({
      clients,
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

const getClientById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const where = { id: parseInt(id) };

    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }

    const client = await prisma.client.findUnique({
      where,
      include: { commandes: true },
    });

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    res.status(200).json(client);
  } catch (error) {
    next(error);
  }
};

const createClient = async (req, res, next) => {
  try {
    // For non-SUPER_ADMIN users, set companyId automatically
    const clientData = { ...req.body };
    if (req.user.role !== 'SUPER_ADMIN') {
      clientData.companyId = req.user.companyId;
    } else if (!clientData.companyId) {
      return res.status(400).json({ message: "companyId is required for SUPER_ADMIN" });
    }

    if (req.body.email) {
      const existingClient = await prisma.client.findFirst({
        where: { 
          email: req.body.email,
          companyId: clientData.companyId 
        },
      });

      if (existingClient) {
        return res.status(400).json({ message: "Email already exists in this company" });
      }
    }

    const client = await prisma.client.create({ data: clientData });
    res.status(201).json(client);
  } catch (error) {
    console.log('Error creating client:', error);
    next(error);
  }
};

const updateClient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const where = { id: parseInt(id) };

    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }

    // Verify client exists and belongs to user's company
    const existingClient = await prisma.client.findUnique({ where });
    if (!existingClient) {
      return res.status(404).json({ message: 'Client not found or access denied' });
    }

    // Prevent non-SUPER_ADMIN from changing companyId
    if (req.user.role !== 'SUPER_ADMIN' && req.body.companyId) {
      return res.status(403).json({ message: 'Cannot change company assignment' });
    }

    if (req.body.email) {
      const existingClient = await prisma.client.findFirst({
        where: { 
          email: req.body.email,
          companyId: req.user.companyId
        },
      });

      if (existingClient) {
        return res.status(400).json({ message: "Email already exists in this company" });
      }
    }
    const client = await prisma.client.update({
      where,
      data: req.body,
    });
    res.status(200).json(client);
  } catch (error) {
    next(error);
  }
};

const deleteClient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const where = { id: parseInt(id) };

    // Add company filter for non-SUPER_ADMIN users
    if (req.user.role !== 'SUPER_ADMIN') {
      where.companyId = req.user.companyId;
    }

    // Verify client exists before deleting
    const existingClient = await prisma.client.findUnique({ where });
    if (!existingClient) {
      return res.status(404).json({ message: 'Client not found or access denied' });
    }

    await prisma.client.delete({ where });
    res.status(200).json({ message: 'Client deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getClients, getClientById, createClient, updateClient, deleteClient };