const prisma = require('../config/database');
const { log } = require('../services/auditService');
const { resolveStaff, notify } = require('../services/notificationService');

const getDepenses = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, userId, name, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;
    const where = {};

    if (req.user.role !== 'SUPER_ADMIN') where.companyId = req.user.companyId;
    if (userId) where.userId = parseInt(userId);
    if (name) where.user = { name: { contains: name } };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(new Date(startDate).getTime() - 60 * 60 * 1000);
      if (endDate)   where.date.lt  = new Date(new Date(endDate).getTime() + 24 * 60 * 60 * 1000);
    }
    if (req.user.role === 'TRANSPORTEUR') where.userId = req.user.id;

    const depenses = await prisma.depense.findMany({
      where,
      skip   : parseInt(skip),
      take   : parseInt(limit),
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    const total = await prisma.depense.count({ where });

    res.status(200).json({
      depenses: depenses.map(d => ({
        ...d,
        date     : d.date?.toLocaleDateString(),
        createdAt: d.createdAt?.toLocaleDateString(),
      })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const getDepenseById = async (req, res, next) => {
  try {
    const depense = await prisma.depense.findUnique({
      where  : { id: parseInt(req.params.id) },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    if (!depense) return res.status(404).json({ message: 'Depense not found' });
    if (req.user.role === 'TRANSPORTEUR' && depense.userId !== req.user.id)
      return res.status(403).json({ message: 'Access denied' });
    if (req.user.role !== 'SUPER_ADMIN' && depense.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    res.status(200).json(depense);
  } catch (error) { next(error); }
};

const createDepense = async (req, res, next) => {
  try {
    const depenseData = { ...req.body, userId: req.user.id };

    if (req.user.role !== 'SUPER_ADMIN') depenseData.companyId = req.user.companyId;
    else if (!req.body.companyId) return res.status(400).json({ message: 'companyId is required for SUPER_ADMIN' });

    const depense = await prisma.depense.create({
      data   : depenseData,
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    await log({
      user    : req.user,
      action  : 'CREATE_DEPENSE',
      entity  : 'Depense',
      entityId: depense.id,
      after   : { amount: depense.amount, description: depense.description, localisation: depense.localisation },
      ip      : req.ip,
    });

    {
      const staff = await resolveStaff(depense.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : depense.companyId,
        type        : 'DEPENSE_CREATED',
        title       : `Expense added — ${Number(depense.amount).toFixed(3)} DT`,
        body        : `${depense.description || 'No description'} · by ${depense.user?.name ?? ''}`.trim(),
        entity      : 'Depense',
        entityId    : depense.id,
      });
    }

    res.status(201).json(depense);
  } catch (error) { next(error); }
};

const updateDepense = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.depense.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ message: 'Depense not found' });

    const depense = await prisma.depense.update({
      where  : { id: parseInt(id) },
      data   : req.body,
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    await log({
      user    : req.user,
      action  : 'UPDATE_DEPENSE',
      entity  : 'Depense',
      entityId: id,
      before  : { amount: existing.amount, description: existing.description },
      after   : { amount: depense.amount,  description: depense.description },
      ip      : req.ip,
    });

    {
      const staff = await resolveStaff(depense.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : depense.companyId,
        type        : 'DEPENSE_UPDATED',
        title       : `Expense updated — ${Number(depense.amount).toFixed(3)} DT`,
        body        : `${depense.description || 'No description'} · by ${depense.user?.name ?? ''}`.trim(),
        entity      : 'Depense',
        entityId    : depense.id,
      });
    }

    res.status(200).json(depense);
  } catch (error) { next(error); }
};

const deleteDepense = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.depense.findUnique({ where: { id: parseInt(id) } });

    if (!existing) return res.status(404).json({ message: 'Depense not found' });
    if (req.user.role !== 'SUPER_ADMIN' && existing.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    await prisma.depense.delete({ where: { id: parseInt(id) } });
    await log({
      user    : req.user,
      action  : 'DELETE_DEPENSE',
      entity  : 'Depense',
      entityId: id,
      before  : { amount: existing.amount, description: existing.description },
      ip      : req.ip,
    });

    {
      const staff = await resolveStaff(existing.companyId, req.user.id);
      await notify({
        recipientIds: staff,
        companyId   : existing.companyId,
        type        : 'DEPENSE_DELETED',
        title       : `Expense deleted — ${Number(existing.amount).toFixed(3)} DT`,
        body        : existing.description || 'No description',
        entity      : 'Depense',
        entityId    : parseInt(id),
      });
    }

    res.status(200).json({ message: 'Depense deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getDepenses, getDepenseById, createDepense, updateDepense, deleteDepense };