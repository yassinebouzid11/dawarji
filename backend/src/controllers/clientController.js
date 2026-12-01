const prisma = require('../config/database');
const { log } = require('../services/auditService');

const getClients = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, name } = req.query;
    const skip = (page - 1) * limit;
    const where = {};

    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;
    if (name) where.name = { contains: name };

    const clients = await prisma.client.findMany({
      where,
      skip   : parseInt(skip),
      take   : parseInt(limit),
      orderBy: { createdAt: 'desc' },
    });
    const total   = await prisma.client.count({ where });

    res.status(200).json({
      clients,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const getClientById = async (req, res, next) => {
  try {
    const where = { id: parseInt(req.params.id) };
    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;

    const client = await prisma.client.findUnique({ where, include: { commandes: true } });
    if (!client) return res.status(404).json({ message: 'Client not found' });
    res.status(200).json(client);
  } catch (error) { next(error); }
};

const createClient = async (req, res, next) => {
  try {
    const clientData = { ...req.body };
    if (req.user.role !== 'SUPER_ADMIN') clientData.companyId = req.user.companyId;
    else if (!clientData.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });

    if (req.body.email) {
      const exists = await prisma.client.findFirst({ where: { email: req.body.email, companyId: clientData.companyId } });
      if (exists) return res.status(400).json({ message: 'Email already exists in this company' });
    }

    const client = await prisma.client.create({ data: clientData });

    await log({
      user    : req.user,
      action  : 'CREATE_CLIENT',
      entity  : 'Client',
      entityId: client.id,
      after   : { name: client.name, email: client.email, phone: client.phone },
      ip      : req.ip,
    });

    res.status(201).json(client);
  } catch (error) { next(error); }
};

const updateClient = async (req, res, next) => {
  try {
    const where = { id: parseInt(req.params.id) };
    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;

    const existing = await prisma.client.findUnique({ where });
    if (!existing) return res.status(404).json({ message: 'Client not found or access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && req.body.companyId)
      return res.status(403).json({ message: 'Cannot change company assignment' });

    if (req.body.email) {
      const dup = await prisma.client.findFirst({ where: { email: req.body.email, companyId: req.user.companyId } });
      if (dup) return res.status(400).json({ message: 'Email already exists in this company' });
    }

    const client = await prisma.client.update({ where, data: req.body });

    await log({
      user    : req.user,
      action  : 'UPDATE_CLIENT',
      entity  : 'Client',
      entityId: req.params.id,
      before  : { name: existing.name, email: existing.email, phone: existing.phone, address: existing.address },
      after   : { name: client.name,   email: client.email,   phone: client.phone,   address: client.address },
      ip      : req.ip,
    });

    res.status(200).json(client);
  } catch (error) { next(error); }
};

const deleteClient = async (req, res, next) => {
  try {
    const where = { id: parseInt(req.params.id) };
    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;

    const existing = await prisma.client.findUnique({ where });
    if (!existing) return res.status(404).json({ message: 'Client not found or access denied' });

    const credit = await prisma.commande.aggregate({
      where: {
        clientId: existing.id,
        paymentMode: 'credit',
        status: { not: 'cancelled' },
      },
      _sum: { totalPrice: true, amountPaid: true },
    });
    const outstanding = Number(credit._sum.totalPrice ?? 0) - Number(credit._sum.amountPaid ?? 0);
    if (outstanding > 1e-6) {
      return res.status(409).json({
        outstanding: Number(outstanding.toFixed(3)),
        message: `Cannot delete client with outstanding credit (${outstanding.toFixed(3)} DT)`,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.commande.updateMany({
        where: { clientId: existing.id },
        data: { clientName: existing.name },
      });
      await tx.client.delete({ where });
    });

    await log({
      user    : req.user,
      action  : 'DELETE_CLIENT',
      entity  : 'Client',
      entityId: req.params.id,
      before  : { name: existing.name, email: existing.email },
      ip      : req.ip,
    });

    res.status(200).json({ message: 'Client deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getClients, getClientById, createClient, updateClient, deleteClient };