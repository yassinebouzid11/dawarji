const prisma = require('../config/database');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Enforces the subscription state on every authenticated request.
 *
 * Skipped entirely when:
 *   - the caller is SUPER_ADMIN
 *   - the caller has no companyId (shouldn't normally happen)
 *
 * Always-open paths (so an expired tenant can still log in, see why they're
 * blocked, and check their notifications):
 *   - /api/auth/*
 *   - /api/subscription/me
 *   - /api/notifications/*
 *
 * Enforcement:
 *   - trial / active           → all allowed
 *   - grace                    → SAFE_METHODS only (read-only); writes get 402
 *   - expired / cancelled      → everything blocked with 402
 *   - no subscription found    → blocked with 402 (defensive)
 */
const requireActiveSubscription = async (req, res, next) => {
  try {
    // Must run after authenticate.
    if (!req.user) return next();

    // Super admin bypasses the subscription layer.
    if (req.user.role === 'SUPER_ADMIN') return next();
    if (!req.user.companyId) return next();

    // The originalUrl includes the mount prefix (e.g. /api/auth/login).
    const path = req.originalUrl.split('?')[0];
    if (path.startsWith('/api/auth/'))           return next();
    if (path === '/api/subscription/me')         return next();
    if (path.startsWith('/api/notifications'))   return next();

    const sub = await prisma.subscription.findUnique({
      where : { companyId: req.user.companyId },
      select: { status: true, endsAt: true },
    });

    if (!sub) {
      return res.status(402).json({
        message            : 'No active subscription for this company.',
        subscriptionStatus : 'missing',
      });
    }

    const { status } = sub;
    if (status === 'trial' || status === 'active') return next();

    if (status === 'grace') {
      if (SAFE_METHODS.has(req.method)) return next();
      return res.status(402).json({
        message            : 'Subscription in grace period — read-only until renewal.',
        subscriptionStatus : 'grace',
        endsAt             : sub.endsAt,
      });
    }

    // expired / cancelled / anything else
    return res.status(402).json({
      message            : 'Subscription is not active.',
      subscriptionStatus : status,
      endsAt             : sub.endsAt,
    });
  } catch (err) { next(err); }
};

module.exports = { requireActiveSubscription };
