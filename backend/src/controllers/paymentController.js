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
 * POST /api/payments/bulk
 * Body: { clientId, amount, notes?, date? }
 *
 * Records ONE payment spread across the client's outstanding credit commandes,
 * allocated oldest-first (FIFO by commande.date). Useful when a client hands
 * the transporteur a single sum that should clear multiple debts.
 *
 *   e.g. client has 3 unpaid credits 50+50+100 DT and pays 170 DT →
 *     payment 50 against #1   (settled)
 *     payment 50 against #2   (settled)
 *     payment 70 against #3   (30 DT remaining)
 *
 * All payment rows + commande updates happen in one transaction.
 * A single PAYMENT_RECORDED / PAYMENT_SETTLED notification summarises the lot.
 */
const recordBulkPayment = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Access denied' });

    const { clientId, amount, notes, date } = req.body;
    if (!clientId) return res.status(400).json({ message: 'clientId is required' });
    const amt = Number(amount);
    if (!(amt > 0)) return res.status(400).json({ message: '`amount` must be > 0' });

    const client = await prisma.client.findUnique({
      where : { id: parseInt(clientId) },
      select: { id: true, name: true, companyId: true },
    });
    if (!client) return res.status(404).json({ message: 'Client not found' });
    if (req.user.role !== 'SUPER_ADMIN' && client.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    const commandes = await prisma.commande.findMany({
      where  : { clientId: client.id, paymentMode: 'credit', status: { not: 'cancelled' } },
      orderBy: { date: 'asc' },
    });
    const candidates = commandes
      .map(c => ({ ...c, remaining: +((c.totalPrice ?? 0) - (c.amountPaid ?? 0)).toFixed(3) }))
      .filter(c => c.remaining > 1e-6);

    const outstanding = +candidates.reduce((s, c) => s + c.remaining, 0).toFixed(3);
    if (outstanding <= 0)
      return res.status(400).json({ message: 'No outstanding credit for this client' });
    if (amt > outstanding + 1e-6)
      return res.status(400).json({ message: `Amount exceeds outstanding (${outstanding})` });

    const payDate = date ? new Date(date) : new Date();
    let leftover = amt;
    const allocations = [];

    await prisma.$transaction(async (tx) => {
      for (const c of candidates) {
        if (leftover <= 1e-6) break;
        const applied  = +Math.min(c.remaining, leftover).toFixed(3);
        const newPaid  = +((c.amountPaid ?? 0) + applied).toFixed(3);
        const settled  = newPaid + 1e-6 >= (c.totalPrice ?? 0);
        const payment  = await tx.payment.create({
          data: {
            commandeId: c.id,
            clientId  : client.id,
            companyId : client.companyId,
            userId    : req.user.id,
            amount    : applied,
            notes     : notes ?? null,
            date      : payDate,
          },
        });
        await tx.commande.update({
          where: { id: c.id },
          data : { amountPaid: newPaid, ...(settled ? { paidAt: payDate } : {}) },
        });
        allocations.push({ commandeId: c.id, paymentId: payment.id, applied, settled });
        leftover = +(leftover - applied).toFixed(3);
      }
    });

    const settledCount = allocations.filter(a => a.settled).length;

    await log({
      user    : req.user,
      action  : 'RECORD_PAYMENT_BULK',
      entity  : 'Client',
      entityId: client.id,
      after   : {
        client       : client.name,
        amount       : amt,
        ordersTouched: allocations.length,
        settledCount,
        allocations,
      },
      ip      : req.ip,
    });

    const staff = await resolveStaff(client.companyId, req.user.id);
    await notify({
      recipientIds: staff,
      companyId   : client.companyId,
      type        : settledCount > 0 ? 'PAYMENT_SETTLED' : 'PAYMENT_RECORDED',
      title       : `Payment ${amt.toFixed(3)} DT recorded`,
      body        : `${client.name} · ${allocations.length} order${allocations.length !== 1 ? 's' : ''}${settledCount ? `, ${settledCount} settled` : ''}`,
      entity      : 'Client',
      entityId    : client.id,
    });

    res.status(201).json({
      clientId    : client.id,
      amount      : amt,
      allocations,
      settledCount,
    });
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

module.exports = { recordPayment, recordBulkPayment, listForCommande };
