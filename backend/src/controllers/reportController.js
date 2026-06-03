const prisma = require('../config/database');

/**
 * Compute the [start, end) timestamps for a given YYYY-MM-DD string,
 * interpreted in the server's local timezone.
 */
const dayRange = (dateStr) => {
  const d = dateStr ? new Date(dateStr) : new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const end   = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return { start, end };
};

const fmtDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * GET /api/reports/transporteurs-daily?date=YYYY-MM-DD
 *
 * Per-transporteur summary for a single day:
 *   - completed commandes (count + sum of totalPrice)
 *   - in-progress commandes (count + sum)
 *   - direct ventes (count + sum)
 *   - depenses (count + sum)
 *   - revenue = completed + ventes
 *   - net = revenue - depenses
 *
 * Permissions: SUPER_ADMIN, COMPANY_MANAGER, REPARTITEUR.
 */
const getTransporteursDaily = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Access denied' });

    const { start, end } = dayRange(req.query.date);
    const companyId = req.user.role === 'SUPER_ADMIN'
      ? (req.query.companyId ? parseInt(req.query.companyId) : null)
      : req.user.companyId;

    // 1. List of transporteurs scoped to the company (or all for SA without companyId)
    const transporteurs = await prisma.user.findMany({
      where: { role: 'TRANSPORTEUR', ...(companyId ? { companyId } : {}) },
      select: { id: true, name: true, email: true, companyId: true },
      orderBy: { name: 'asc' },
    });

    if (transporteurs.length === 0) {
      return res.status(200).json({ date: fmtDay(start), transporteurs: [] });
    }

    const ids = transporteurs.map(t => t.id);
    const dateFilter = { gte: start, lt: end };

    // 2. Aggregate in parallel — group commandes by paymentMode too so we can
    //    split the completed bucket into cash (counts as revenue) and credit
    //    (does NOT count as revenue — the client still owes the money).
    //    Payments table is queried separately to attribute credit collections
    //    to the user who recorded them on the day.
    const [commandesAgg, ventesAgg, depensesAgg, paymentsAgg] = await Promise.all([
      prisma.commande.groupBy({
        by: ['transporteurId', 'status', 'paymentMode'],
        where: { transporteurId: { in: ids }, date: dateFilter },
        _count: { _all: true },
        _sum: { totalPrice: true },
      }),
      prisma.vente.groupBy({
        by: ['userId'],
        where: { userId: { in: ids }, date: dateFilter },
        _count: { _all: true },
        _sum: { totalPrice: true },
      }),
      prisma.depense.groupBy({
        by: ['userId'],
        where: { userId: { in: ids }, date: dateFilter },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.payment.groupBy({
        by: ['userId'],
        where: { userId: { in: ids }, date: dateFilter },
        _count: { _all: true },
        _sum: { amount: true },
      }),
    ]);

    // 3. Index by transporteur: each status bucket carries a combined count/total
    //    (for the existing "Delivered" column) plus a cash/credit split.
    const emptyBucket = () => ({
      count: 0, total: 0,
      cash  : { count: 0, total: 0 },
      credit: { count: 0, total: 0 },
    });
    const commandesByUser = new Map();
    for (const row of commandesAgg) {
      const bucket   = commandesByUser.get(row.transporteurId) || {};
      const statusB  = (bucket[row.status] ??= emptyBucket());
      const slot     = row.paymentMode === 'credit' ? statusB.credit : statusB.cash;
      slot.count    += row._count._all;
      slot.total    += Number(row._sum.totalPrice || 0);
      statusB.count += row._count._all;
      statusB.total += Number(row._sum.totalPrice || 0);
      commandesByUser.set(row.transporteurId, bucket);
    }
    const ventesByUser   = new Map(ventesAgg.map(r => [r.userId, { count: r._count._all, total: Number(r._sum.totalPrice || 0) }]));
    const depensesByUser = new Map(depensesAgg.map(r => [r.userId, { count: r._count._all, total: Number(r._sum.amount || 0) }]));
    const paymentsByUser = new Map(paymentsAgg.map(r => [r.userId, { count: r._count._all, total: Number(r._sum.amount || 0) }]));

    // 4. Compose final per-transporteur rows.
    //    revenue = completed CASH commandes + ventes (credit excluded).
    //    creditTaken surfaces the credit slice of completed orders as its own line.
    const rows = transporteurs.map(t => {
      const c = commandesByUser.get(t.id) || {};
      const completed   = c.completed   || emptyBucket();
      const inProgress  = c.in_progress || emptyBucket();
      const pending     = c.pending     || emptyBucket();
      const cancelled   = c.cancelled   || emptyBucket();
      const ventes            = ventesByUser.get(t.id)   || { count: 0, total: 0 };
      const depenses          = depensesByUser.get(t.id) || { count: 0, total: 0 };
      const paymentsCollected = paymentsByUser.get(t.id) || { count: 0, total: 0 };

      const completedCashTotal = +(completed.cash.total).toFixed(3);
      // Revenue = cash sales on delivery + direct sales + credit collected today.
      // Credit completed (creditTaken) is NOT in revenue — only the cash that
      // actually changed hands is.
      const revenue            = +(completedCashTotal + ventes.total + paymentsCollected.total).toFixed(3);
      const net                = +(revenue - depenses.total).toFixed(3);
      const creditTaken        = {
        count: completed.credit.count,
        total: +(completed.credit.total).toFixed(3),
      };

      return {
        id: t.id, name: t.name, email: t.email,
        commandes: { completed, inProgress, pending, cancelled },
        ventes, depenses,
        paymentsCollected,
        revenue, net,
        creditTaken,
      };
    });

    res.status(200).json({ date: fmtDay(start), transporteurs: rows });
  } catch (error) { next(error); }
};

/**
 * GET /api/reports/transporteur-daily/:userId?date=YYYY-MM-DD
 *
 * Detail view for a single transporteur on a single day. Returns the actual
 * commandes / ventes / depenses rows so the dashboard can render a breakdown.
 */
const getTransporteurDailyDetails = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Access denied' });

    const userId = parseInt(req.params.userId);
    const { start, end } = dayRange(req.query.date);

    const transporteur = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, companyId: true },
    });
    if (!transporteur || transporteur.role !== 'TRANSPORTEUR')
      return res.status(404).json({ message: 'Transporteur not found' });
    if (req.user.role !== 'SUPER_ADMIN' && transporteur.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    const dateFilter = { gte: start, lt: end };
    const [commandes, ventes, depenses, payments] = await Promise.all([
      prisma.commande.findMany({
        where: { transporteurId: userId, date: dateFilter },
        orderBy: { date: 'desc' },
        include: {
          client: { select: { id: true, name: true, address: true } },
          commandeProduits: { include: { produit: { select: { id: true, productName: true, unitPrice: true } } } },
        },
      }),
      prisma.vente.findMany({
        where: { userId, date: dateFilter },
        orderBy: { date: 'desc' },
        include: {
          venteProduits: { include: { produit: { select: { id: true, productName: true } } } },
        },
      }),
      prisma.depense.findMany({
        where: { userId, date: dateFilter },
        orderBy: { date: 'desc' },
      }),
      // Credit collections recorded by this transporteur on this day.
      prisma.payment.findMany({
        where: { userId, date: dateFilter },
        orderBy: { date: 'desc' },
        include: {
          client  : { select: { id: true, name: true } },
          commande: { select: { id: true, totalPrice: true, status: true } },
        },
      }),
    ]);

    res.status(200).json({
      date: fmtDay(start),
      transporteur: { id: transporteur.id, name: transporteur.name, email: transporteur.email },
      commandes, ventes, depenses, payments,
    });
  } catch (error) { next(error); }
};

module.exports = { getTransporteursDaily, getTransporteurDailyDetails };
