const prisma = require('../config/database');




const log = async ({ user, action, entity, entityId, before, after, ip }) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId   : user.id,
        userName : user.name,
        userRole : user.role,
        companyId: user.companyId ?? null,
        action,
        entity,
        entityId : entityId != null ? String(entityId) : null,
        before   : before ?? null,
        after    : after  ?? null,
        ip       : ip     ?? null,
      },
    });
  } catch (err) {
    // Log to console but never crash the request
    console.error('[AuditLog] Failed to write log:', err.message);
  }
};


const purgeOldLogs = async () => {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 60);

  const { count } = await prisma.auditLog.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  console.log(`[AuditLog] Purged ${count} logs older than 60 days.`);
  return count;
};

module.exports = { log, purgeOldLogs };
