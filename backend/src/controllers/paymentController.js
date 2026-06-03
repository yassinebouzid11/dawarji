const prisma = require('../config/database');
const { log } = require('../services/auditService');
const { resolveStaff, notify } = require('../services/notificationService');

/**
 * POST /api/payments
 * Body: { commandeId, amount, notes?, date? }
 *
 * Records a settlement against a credit commande.
 *  - Only on commandes with paymentMode='credit'.
 *  - amount must be > 0 and ≤ remaining.
 *  - Updates commande.amountPaid; sets paidAt when fully settled.
 *  - Emits PAYMENT_RECORDED (and PAYMENT_SETTLED when fully paid) to company staff (excluding actor).
 */
const recordPayment = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Access denied' });

    const { commandeId, amount, notes, date } = req.body;
    if (!commandeId)             return res.status(400).json({ message: 'commandeId is required' });
    const amt = Number(amount);
    if (!(amt > 0))              return res.status(400).json({ message: '`amount` must be > 0' });

    const commande = await prisma.commande.findUnique({
      where  : { id: parseInt(commandeId) },
      include: { client: { select: { id: true, name: true } } },
    });
    if (!commande) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });
    
    if (commande.paymentMode !== 'credit')
      return res.status(400).json({ message: 'Commande is not on credit' });
    if (commande.status === 'cancelled')
      return res.status(400).json({ message: 'Cannot pay against a cancelled commande' });

    const total     = commande.totalPrice ?? 0;
    const paid      = commande.amountPaid ?? 0;
    const remaining = +(total - paid).toFixed(3);
    if (remaining <= 0)
      return res.status(400).json({ message: 'Commande already fully paid' });
    if (amt > remaining + 1e-6)
      return res.status(400).json({ message: `Amount exceeds remaining (${remaining})` });

    const newPaid    = +(paid + amt).toFixed(3);
    const settled    = newPaid + 1e-6 >= total;
    const paidAtNext = settled ? new Date() : null;

    const result = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          commandeId: commande.id,
          clientId  : commande.clientId,
          companyId : commande.companyId,
          userId    : req.user.id,
          amount    : amt,
          notes     : notes ?? null,
          date      : date ? new Date(date) : new Date(),
        },
      });
      await tx.commande.update({
        where: { id: commande.id },
        data : { amountPaid: newPaid, ...(settled ? { paidAt: paidAtNext } : {}) },
      });
      return p;
    });

    await log({
      user    : req.user,
      action  : 'RECORD_PAYMENT',
      entity  : 'Payment',
      entityId: result.id,
      after   : {
        commandeId: commande.id,
        client    : commande.client?.name,
        amount    : amt,
        settled,
      },
      ip      : req.ip,
    });

    // Notify company staff (manager/répartiteur) — exclude the actor.
    const staff = await resolveStaff(commande.companyId, req.user.id);
    await notify({
      recipientIds: staff,
      companyId   : commande.companyId,
      type        : settled ? 'PAYMENT_SETTLED' : 'PAYMENT_RECORDED',
      title       : settled
        ? `Order #${commande.id} fully settled`
        : `Payment ${amt.toFixed(3)} DT recorded`,
      body        : `${commande.client?.name ?? 'Client'} · remaining ${(total - newPaid).toFixed(3)} DT`,
      entity      : 'Commande',
      entityId    : commande.id,
    });

    res.status(201).json({ payment: result, commande: { id: commande.id, amountPaid: newPaid, paidAt: paidAtNext, total } });
  } catch (error) { next(error); }
};

/**
 * GET /api/payments?commandeId=...
 */
const listForCommande = async (req, res, next) => {
  try {
    const cid = parseInt(req.query.commandeId);
    if (!cid) return res.status(400).json({ message: 'commandeId is required' });

    const commande = await prisma.commande.findUnique({ where: { id: cid }, select: { companyId: true } });
    if (!commande) return res.status(404).json({ message: 'Commande not found' });
    if (req.user.role !== 'SUPER_ADMIN' && commande.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    const payments = await prisma.payment.findMany({
      where  : { commandeId: cid },
      orderBy: { date: 'desc' },
      include: { user: { select: { id: true, name: true } } },
    });
    res.status(200).json({ payments });
  } catch (error) { next(error); }
};

module.exports = { recordPayment, listForCommande };
