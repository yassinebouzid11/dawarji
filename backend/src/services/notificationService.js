const prisma = require('../config/database');
const { emitToUser } = require('../socket');

/**
 * IDs of all COMPANY_MANAGER + REPARTITEUR in a company, excluding `excludeUserId`
 * (the user who performed the action — no self-notifications).
 */
async function resolveStaff(companyId, excludeUserId) {
  if (!companyId) return [];
  const users = await prisma.user.findMany({
    where: {
      companyId,
      role: { in: ['COMPANY_MANAGER', 'REPARTITEUR'] },
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    },
    select: { id: true },
  });
  return users.map(u => u.id);
}

/**
 * Persist one notification per recipient and push each over the socket.
 * Best-effort — never throws into the request flow.
 */
async function notify({ recipientIds, companyId, type, title, body, entity, entityId }) {
  try {
    if (!recipientIds?.length) return;
    for (const userId of recipientIds) {
      const n = await prisma.notification.create({
        data: {
          userId,
          companyId: companyId ?? null,
          type,
          title,
          body    : body ?? null,
          entity  : entity ?? null,
          entityId: entityId != null ? String(entityId) : null,
        },
      });
      emitToUser(userId, 'notification', n);
    }
  } catch (err) {
    console.error('[Notification] Failed to notify:', err.message);
  }
}

/**
 * Live order push for the mobile transporteur (no DB row — the mobile app
 * just reacts: toast + refresh). `event` is 'order:new' or 'order:update'.
 */
function pushOrder(transporteurId, event, commande) {
  if (!transporteurId) return;
  emitToUser(transporteurId, event, {
    id        : commande.id,
    status    : commande.status,
    clientName: commande.client?.name ?? null,
    totalPrice: commande.totalPrice ?? null,
  });
}

module.exports = { resolveStaff, notify, pushOrder };
