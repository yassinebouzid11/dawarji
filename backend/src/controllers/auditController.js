const prisma = require('../config/database');

/**
 * GET /api/audit
 *
 * - SUPER_ADMIN  : sees all logs (no companyId filter), can filter by companyId query param
 * - COMPANY_MANAGER : sees only his company's logs
 */
const getLogs = async (req, res, next) => {
  try {
    const {
      page       = 1,
      limit      = 5,
      action,
      entity,
      userId,
      companyId,  // SUPER_ADMIN only filter
      startDate,
      endDate,
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    // ── Scope by role ──────────────────────────────────────────────────────
    if (req.user.role === 'COMPANY_MANAGER') {
      where.companyId = req.user.companyId;
    } else if (req.user.role === 'SUPER_ADMIN') {
      // Sees all logs across every company; optional company filter.
      if (companyId) where.companyId = parseInt(companyId);
    }

    // ── Optional filters ───────────────────────────────────────────────────
    if (action)   where.action   = { contains: action };
    if (entity)   where.entity   = entity;
    if (userId)   where.userId   = parseInt(userId);

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate)   where.createdAt.lte = new Date(new Date(endDate).getTime() + 24 * 60 * 60 * 1000);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take   : parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          user   : { select: { id: true, name: true, role: true } },
          company: { select: { id: true, name: true } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.status(200).json({
      logs,
      pagination: {
        page : parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/audit/:id  — single log entry detail
 */
const getLogById = async (req, res, next) => {
  try {
    const log = await prisma.auditLog.findUnique({
      where  : { id: parseInt(req.params.id) },
      include: {
        user   : { select: { id: true, name: true, role: true } },
        company: { select: { id: true, name: true } },
      },
    });

    if (!log) return res.status(404).json({ message: 'Log entry not found' });

    // Company manager can only see his company's logs
    if (req.user.role === 'COMPANY_MANAGER' && log.companyId !== req.user.companyId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.status(200).json(log);
  } catch (error) {
    next(error);
  }
};

module.exports = { getLogs, getLogById };
