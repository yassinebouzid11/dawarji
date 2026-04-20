const prisma = require('../config/database');

const getClients = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, name } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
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
    const client = await prisma.client.findUnique({
      where: { id: parseInt(id) },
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
    const existingClient = await prisma.client.findUnique({
      where: { email: req.body.email },
    });

    if (existingClient) {
      return res.status(400).json({ message: "Email already exists" });
    }
    const client = await prisma.client.create({ data: req.body });
    res.status(201).json(client);
  } catch (error) {
    next(error);
  }
};

const updateClient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const client = await prisma.client.update({
      where: { id: parseInt(id) },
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
    await prisma.client.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'Client deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getClients, getClientById, createClient, updateClient, deleteClient };