const prisma = require('../config/database');
const { notify } = require('./notificationService');

const TRIAL_DAYS  = 14;
const GRACE_DAYS  = 7;
const WARN_DAYS   = 7;   // notify "expires soon" this many days before endsAt

const addDays = (d, n) => new Date(d.getTime() + n * 24 * 60 * 60 * 1000);


const canWrite = (sub) => sub && (sub.status === 'trial' || sub.status === 'active');


const canRead = (sub) => sub && (sub.status === 'trial' || sub.status === 'active' || sub.status === 'grace');

/**
 * Create the trial subscription for a brand-new company.
 * Called from companyController.createCompany.
 */
async function createTrialFor(companyId) {
  const now = new Date();
  const trialEnds = addDays(now, TRIAL_DAYS);
  return prisma.subscription.create({
    data: {
      companyId,
      status   : 'trial',
      startedAt: now,
      endsAt   : trialEnds,
      trialEnds,
    },
  });
}

/**
 * Move subscriptions through the lifecycle based on the current time:
 *   trial   → active  when trialEnds passes (endsAt still in future)
 *   active  → grace   when endsAt passes
 *   grace   → expired when endsAt + GRACE_DAYS passes
 * Also fires warning notifications:
 *   - WARN_DAYS before endsAt: managers + super admin (only once per period, dedup loose).
 *   - On transition to grace and expired: managers + super admin.
 */
async function runLifecycleTick() {
  const now = new Date();

  // 1) trial → active (trial period over but still inside paid window)
  const trialDone = await prisma.subscription.findMany({
    where: { status: 'trial', trialEnds: { lte: now }, endsAt: { gt: now } },
    select: { id: true, companyId: true, endsAt: true },
  });
  for (const s of trialDone) {
    await prisma.subscription.update({ where: { id: s.id }, data: { status: 'active' } });
    await notifyCompanyAndSupers(s.companyId, {
      type : 'SUBSCRIPTION_ACTIVATED',
      title: `Subscription active`,
      body : `Your subscription is now active until ${s.endsAt.toLocaleDateString('fr-TN')}.`,
    });
  }

  // 2) active/trial → grace (endsAt reached)
  const lapsing = await prisma.subscription.findMany({
    where: { status: { in: ['trial', 'active'] }, endsAt: { lte: now } },
    select: { id: true, companyId: true, endsAt: true },
  });
  for (const s of lapsing) {
    await prisma.subscription.update({ where: { id: s.id }, data: { status: 'grace' } });
    await notifyCompanyAndSupers(s.companyId, {
      type : 'SUBSCRIPTION_GRACE',
      title: 'Subscription expired — read-only',
      body : `Renew within ${GRACE_DAYS} days to restore full access. Read-only until then.`,
    });
  }

  // 3) grace → expired (endsAt + GRACE_DAYS reached)
  const expiring = await prisma.subscription.findMany({
    where: { status: 'grace', endsAt: { lte: addDays(now, -GRACE_DAYS) } },
    select: { id: true, companyId: true },
  });
  for (const s of expiring) {
    await prisma.subscription.update({ where: { id: s.id }, data: { status: 'expired' } });
    await notifyCompanyAndSupers(s.companyId, {
      type : 'SUBSCRIPTION_EXPIRED',
      title: 'Subscription expired',
      body : 'All actions are blocked. Contact your administrator to renew.',
    });
  }

  // 4) "expires soon" warning — between WARN_DAYS and WARN_DAYS-1 from endsAt.
  // Loose dedup: only fire when there's no prior SUBSCRIPTION_EXPIRES_SOON for the
  // same company within the last 24h (the job runs once a day, so this is enough).
  const warnSoon = await prisma.subscription.findMany({
    where: {
      status: { in: ['trial', 'active'] },
      endsAt: { gt: now, lte: addDays(now, WARN_DAYS) },
    },
    select: { id: true, companyId: true, endsAt: true },
  });
  for (const s of warnSoon) {
    const recent = await prisma.notification.findFirst({
      where: {
        companyId: s.companyId,
        type     : 'SUBSCRIPTION_EXPIRES_SOON',
        createdAt: { gte: addDays(now, -1) },
      },
      select: { id: true },
    });
    if (recent) continue;
    const days = Math.max(1, Math.ceil((s.endsAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
    await notifyCompanyAndSupers(s.companyId, {
      type : 'SUBSCRIPTION_EXPIRES_SOON',
      title: `Subscription expires in ${days} day${days === 1 ? '' : 's'}`,
      body : `Contact your administrator to renew before ${s.endsAt.toLocaleDateString('fr-TN')}.`,
    });
  }
}

/**
 * Send a notification to every COMPANY_MANAGER + REPARTITEUR of the company,
 * plus every SUPER_ADMIN so they see expiry activity platform-wide.
 */
async function notifyCompanyAndSupers(companyId, { type, title, body }) {
  const staff = await prisma.user.findMany({
    where : { companyId, role: { in: ['COMPANY_MANAGER', 'REPARTITEUR'] } },
    select: { id: true },
  });
  const supers = await prisma.user.findMany({
    where : { role: 'SUPER_ADMIN' },
    select: { id: true },
  });
  const recipientIds = [...new Set([...staff.map(u => u.id), ...supers.map(u => u.id)])];

  await notify({
    recipientIds,
    companyId,
    type,
    title,
    body,
    entity  : 'Subscription',
    entityId: null,
  });
}

module.exports = {
  TRIAL_DAYS,
  GRACE_DAYS,
  WARN_DAYS,
  canRead,
  canWrite,
  createTrialFor,
  runLifecycleTick,
};
