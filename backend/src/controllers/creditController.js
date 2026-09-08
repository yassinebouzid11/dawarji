const prisma = require('../config/database');


const listClientsCredit = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Access denied' });

    const companyId = req.user.role === 'SUPER_ADMIN'
      ? (req.query.companyId ? parseInt(req.query.companyId) : null)
      : req.user.companyId;

    const where = {
      paymentMode: 'credit',
      status     : { not: 'cancelled' },
      clientId   : { not: null },
      ...(companyId ? { companyId } : {}),
    };


    const grouped = await prisma.commande.groupBy({
      by    : ['clientId'],
      where,
      _sum  : { totalPrice: true, amountPaid: true },
      _count: { _all: true },
    });

    const clientIds = grouped.map(g => g.clientId);
    if (clientIds.length === 0) {
      return res.status(200).json({ clients: [], totals: emptyTotals() });
    }


    const lastPayments = await prisma.payment.groupBy({
      by   : ['clientId'],
      where: { clientId: { in: clientIds } },
      _max : { date: true },
    });
    const lastPaymentMap = new Map(lastPayments.map(p => [p.clientId, p._max.date]));


    const clients = await prisma.client.findMany({
      where : { id: { in: clientIds } },
      select: { id: true, name: true, email: true, phone: true },
    });
    const clientMap = new Map(clients.map(c => [c.id, c]));

    const rows = grouped.map(g => {
      const taken = Number(g._sum.totalPrice ?? 0);
      const paid  = Number(g._sum.amountPaid ?? 0);
      const c     = clientMap.get(g.clientId);
      return {
        clientId      : g.clientId,
        name          : c?.name  ?? '—',
        email         : c?.email ?? null,
        phone         : c?.phone ?? null,
        ordersCount   : g._count._all,
        totalTaken    : +taken.toFixed(3),
        totalPaid     : +paid.toFixed(3),
        outstanding   : +(taken - paid).toFixed(3),
        lastPaymentAt : lastPaymentMap.get(g.clientId) ?? null,
      };
    });


    const search = (req.query.search || '').toString().trim().toLowerCase();
    const filtered = search
      ? rows.filter(r => r.name.toLowerCase().includes(search))
      : rows;

    filtered.sort((a, b) => b.outstanding - a.outstanding);

    const totals = filtered.reduce((acc, r) => ({
      clients     : acc.clients + 1,
      ordersCount : acc.ordersCount + r.ordersCount,
      totalTaken  : +(acc.totalTaken  + r.totalTaken ).toFixed(3),
      totalPaid   : +(acc.totalPaid   + r.totalPaid  ).toFixed(3),
      outstanding : +(acc.outstanding + r.outstanding).toFixed(3),
    }), emptyTotals());

    res.status(200).json({ clients: filtered, totals });
  } catch (error) { next(error); }
};

const emptyTotals = () => ({ clients: 0, ordersCount: 0, totalTaken: 0, totalPaid: 0, outstanding: 0 });


const getClientCredit = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Access denied' });

    const clientId = parseInt(req.params.id);
    const client = await prisma.client.findUnique({
      where : { id: clientId },
      select: { id: true, name: true, email: true, phone: true, address: true, companyId: true },
    });
    if (!client) return res.status(404).json({ message: 'Client not found' });
    if (req.user.role !== 'SUPER_ADMIN' && client.companyId !== req.user.companyId)
      return res.status(403).json({ message: 'Access denied' });

    const commandes = await prisma.commande.findMany({
      where  : {
        clientId,
        paymentMode: 'credit',
        status     : { not: 'cancelled' },
},
      orderBy: { date: 'desc' },
      include: {
        payments: { orderBy: { date: 'desc' }, include: { user: { select: { id: true, name: true } } } },
      },
    });

    const enriched = commandes.map(c => ({
      ...c,
      remaining: +((c.totalPrice ?? 0) - (c.amountPaid ?? 0)).toFixed(3),
    }));

    const totals = enriched.reduce((acc, c) => ({
      ordersCount : acc.ordersCount + 1,
      totalTaken  : +(acc.totalTaken  + (c.totalPrice ?? 0)).toFixed(3),
      totalPaid   : +(acc.totalPaid   + (c.amountPaid ?? 0)).toFixed(3),
      outstanding : +(acc.outstanding + c.remaining       ).toFixed(3),
    }), { ordersCount: 0, totalTaken: 0, totalPaid: 0, outstanding: 0 });

    res.status(200).json({ client, commandes: enriched, totals });
  } catch (error) { next(error); }
};

module.exports = { listClientsCredit, getClientCredit };
