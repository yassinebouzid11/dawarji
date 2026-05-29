const prisma = require('../config/database');
const { log } = require('../services/auditService');
const { TRIAL_DAYS, GRACE_DAYS, createTrialFor } = require('../services/subscriptionService');

const addDays = (d, n) => new Date(d.getTime() + n * 24 * 60 * 60 * 1000);
const isInt = (v) => Number.isInteger(v);

const shape = (s) => {
  if (!s) return null;
  const now    = Date.now();
  const ends   = s.endsAt?.getTime?.() ?? new Date(s.endsAt).getTime();
  const daysLeft = Math.ceil((ends - now) / (24 * 60 * 60 * 1000));
  return {
    ...s,
    daysLeft,
    canWrite: s.status === 'trial' || s.status === 'active',
    canRead : s.status !== 'expired' && s.status !== 'cancelled',
  };
};

/**
 * GET /api/subscription
 * The caller's own company subscription (any role except super admin, who has none).
 */
const getMine = async (req, res, next) => {
  try {
    if (req.user.role === 'SUPER_ADMIN') {
      return res.status(200).json({ subscription: null, superAdmin: true });
    }
    if (!req.user.companyId) {
      return res.status(404).json({ message: 'No company associated' });
    }
    const sub = await prisma.subscription.findUnique({ where: { companyId: req.user.companyId } });
    res.status(200).json({ subscription: shape(sub) });
  } catch (error) { next(error); }
};

/**
 * GET /api/subscriptions  (SUPER_ADMIN)
 * Lists every company with its current subscription state.
 */
const listAll = async (req, res, next) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN') return res.status(403).json({ message: 'Access denied' });
    const rows = await prisma.company.findMany({
      orderBy: { name: 'asc' },
      select : {
        id: true, name: true, email: true,
        subscription: true,
      },
    });
    res.status(200).json({
      companies: rows.map(c => ({
        id          : c.id,
        name        : c.name,
        email       : c.email,
        subscription: shape(c.subscription),
      })),
    });
  } catch (error) { next(error); }
};

/**
 * POST /api/subscriptions/extend  (SUPER_ADMIN)
 * Body: { companyId, endsAt? (ISO) | days? (int), notes? }
 *
 * If `days` is provided, extends from max(now, current endsAt) by that many days.
 * If `endsAt` is provided, sets it directly.
 * Always flips the subscription to 'active' (creating one if missing).
 */
const extend = async (req, res, next) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN') return res.status(403).json({ message: 'Access denied' });
    const { companyId, endsAt, days, notes } = req.body;
    if (!companyId) return res.status(400).json({ message: 'companyId is required' });

    const company = await prisma.company.findUnique({ where: { id: parseInt(companyId) } });
    if (!company) return res.status(404).json({ message: 'Company not found' });

    const existing = await prisma.subscription.findUnique({ where: { companyId: company.id } });

    // Resolve the new endsAt.
    let nextEndsAt;
    if (endsAt) {
      nextEndsAt = new Date(endsAt);
      if (isNaN(nextEndsAt.getTime())) return res.status(400).json({ message: 'Invalid endsAt' });
    } else if (isInt(days) && days > 0) {
      const base = existing && existing.endsAt > new Date() ? existing.endsAt : new Date();
      nextEndsAt = addDays(base, days);
    } else {
      return res.status(400).json({ message: 'Provide either `endsAt` or a positive `days`' });
    }

    const before = existing
      ? { status: existing.status, endsAt: existing.endsAt, notes: existing.notes }
      : null;

    const sub = await prisma.subscription.upsert({
      where : { companyId: company.id },
      create: {
        companyId: company.id,
        status   : 'active',
        startedAt: new Date(),
        endsAt   : nextEndsAt,
        notes    : notes ?? null,
      },
      update: {
        status   : 'active',
        endsAt   : nextEndsAt,
        notes    : notes !== undefined ? notes : existing?.notes ?? null,
      },
    });

    await log({
      user    : req.user,
      action  : existing ? 'EXTEND_SUBSCRIPTION' : 'CREATE_SUBSCRIPTION',
      entity  : 'Subscription',
      entityId: sub.id,
      before,
      after   : { status: sub.status, endsAt: sub.endsAt, notes: sub.notes, company: company.name },
      ip      : req.ip,
    });

    res.status(200).json({ subscription: shape(sub) });
  } catch (error) { next(error); }
};

/**
 * POST /api/subscriptions/start-trial  (SUPER_ADMIN)
 * Body: { companyId, days? }
 *
 * Creates (or replaces) the subscription as a fresh trial of `days` days
 * (defaults to TRIAL_DAYS = 14). Use this when first onboarding a company.
 */
const startTrial = async (req, res, next) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN') return res.status(403).json({ message: 'Access denied' });
    const { companyId, days } = req.body;
    if (!companyId) return res.status(400).json({ message: 'companyId is required' });

    const company = await prisma.company.findUnique({ where: { id: parseInt(companyId) } });
    if (!company) return res.status(404).json({ message: 'Company not found' });

    const length = isInt(days) && days > 0 ? days : TRIAL_DAYS;
    const existing = await prisma.subscription.findUnique({ where: { companyId: company.id } });

    let sub;
    if (existing) {
      const now = new Date();
      const ends = addDays(now, length);
      sub = await prisma.subscription.update({
        where: { id: existing.id },
        data : { status: 'trial', startedAt: now, endsAt: ends, trialEnds: ends },
      });
    } else {
      // Reuse the service helper; honor the override `length` if provided.
      sub = await createTrialFor(company.id);
      if (length !== TRIAL_DAYS) {
        const now = new Date();
        const ends = addDays(now, length);
        sub = await prisma.subscription.update({
          where: { id: sub.id },
          data : { endsAt: ends, trialEnds: ends },
        });
      }
    }

    await log({
      user    : req.user,
      action  : 'START_TRIAL_SUBSCRIPTION',
      entity  : 'Subscription',
      entityId: sub.id,
      before  : existing ? { status: existing.status, endsAt: existing.endsAt } : null,
      after   : { status: sub.status, endsAt: sub.endsAt, days: length, company: company.name },
      ip      : req.ip,
    });

    res.status(200).json({ subscription: shape(sub) });
  } catch (error) { next(error); }
};

/**
 * PATCH /api/subscriptions/:id/cancel  (SUPER_ADMIN)
 */
const cancel = async (req, res, next) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN') return res.status(403).json({ message: 'Access denied' });
    const id = parseInt(req.params.id);
    const existing = await prisma.subscription.findUnique({ where: { id }, include: { company: { select: { name: true } } } });
    if (!existing) return res.status(404).json({ message: 'Subscription not found' });

    const sub = await prisma.subscription.update({
      where: { id },
      data : { status: 'cancelled' },
    });

    await log({
      user    : req.user,
      action  : 'CANCEL_SUBSCRIPTION',
      entity  : 'Subscription',
      entityId: id,
      before  : { status: existing.status, endsAt: existing.endsAt },
      after   : { status: sub.status, endsAt: sub.endsAt, company: existing.company.name },
      ip      : req.ip,
    });

    res.status(200).json({ subscription: shape(sub) });
  } catch (error) { next(error); }
};

module.exports = { getMine, listAll, extend, cancel, startTrial, TRIAL_DAYS, GRACE_DAYS };
