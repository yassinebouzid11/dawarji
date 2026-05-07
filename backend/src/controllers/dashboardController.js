const prisma = require('../config/database');

const getDashboard = async (req, res, next) => {
  try {
    const { role, companyId } = req.user;
    const isSuperAdmin = role === 'SUPER_ADMIN';
    const where = isSuperAdmin ? {} : { companyId };

    const now           = new Date();
    const startOfToday  = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth  = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLast6  = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    // ── Previous month bounds (for % change) ─────────────────────────────────
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth   = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    if (isSuperAdmin) {
      // ════════════════════════════════════════════════════════════════════════
      // SUPER_ADMIN dashboard — platform metrics only, no company data
      // ════════════════════════════════════════════════════════════════════════
      const thirtyDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
      const sevenDaysAgo  = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
      const sixtyDaysAgo  = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd   = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

      const [
        totalCompanies,
        totalUsers,
        newCompaniesThisMonth,
        newCompaniesLastMonth,
        newUsersThisMonth,
        roleBreakdown,
        activeCompanyIds,
        activeUsersThisWeekRaw,
        activeUsersTodayRaw,
        topCompaniesRaw,
        actionsLast30Raw,
      ] = await Promise.all([

        prisma.company.count(),

        prisma.user.count(),

        prisma.company.count({ where: { createdAt: { gte: startOfMonth } } }),

        prisma.company.count({ where: { createdAt: { gte: lastMonthStart, lte: lastMonthEnd } } }),

        prisma.user.count({ where: { createdAt: { gte: startOfMonth } } }),

        // Users by role
        prisma.user.groupBy({
          by: ['role'],
          _count: { id: true },
        }),

        // Companies active in last 30 days (via audit logs)
        prisma.auditLog.findMany({
          where : { createdAt: { gte: thirtyDaysAgo }, companyId: { not: null } },
          select: { companyId: true },
          distinct: ['companyId'],
        }),

        // Distinct users who performed any action in last 7 days
        prisma.auditLog.findMany({
          where : { createdAt: { gte: sevenDaysAgo } },
          select: { userId: true },
          distinct: ['userId'],
        }),

        // Distinct users who performed any action today
        prisma.auditLog.findMany({
          where : { createdAt: { gte: startOfToday } },
          select: { userId: true },
          distinct: ['userId'],
        }),

        // Top 3 most active companies by action count in last 30 days
        prisma.auditLog.groupBy({
          by     : ['companyId'],
          where  : { createdAt: { gte: thirtyDaysAgo }, companyId: { not: null } },
          _count : { id: true },
          orderBy: { _count: { id: 'desc' } },
          take   : 3,
        }),

        // Daily action count for last 30 days
        Promise.all(
          Array.from({ length: 30 }, (_, i) => {
            const d     = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
            const end   = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
            const label = d.toLocaleDateString('fr-TN', { day: '2-digit', month: 'short' });
            return prisma.auditLog.count({
              where: { createdAt: { gte: start, lte: end } },
            }).then(count => ({ day: label, actions: count }));
          })
        ),
      ]);

      // Active companies from audit logs
      const activeSet       = new Set(activeCompanyIds.map(u => u.companyId).filter(Boolean));
      const activeCompanies = activeSet.size;

      // Inactive = registered more than 60 days ago and NOT in activeSet
      const inactiveCompanies = await prisma.company.count({
        where: {
          createdAt: { lt: sixtyDaysAgo },
          id       : { notIn: [...activeSet] },
        },
      });

      // Hydrate company names for top companies
      const topCompanyIds  = topCompaniesRaw.map(c => c.companyId).filter(Boolean);
      const topCompanyList = await prisma.company.findMany({
        where : { id: { in: topCompanyIds } },
        select: { id: true, name: true },
      });
      const topCompanyMap = Object.fromEntries(topCompanyList.map(c => [c.id, c.name]));

      // % growth: companies this month vs last month
      const pct = (cur, prev) => {
        if (!prev) return cur > 0 ? 100 : 0;
        return parseFloat((((cur - prev) / prev) * 100).toFixed(1));
      };

      return res.status(200).json({
        role: 'SUPER_ADMIN',
        kpis: {
          totalCompanies,
          activeCompanies,
          inactiveCompanies,
          newCompaniesThisMonth,
          totalUsers,
          newUsersThisMonth,
          companiesGrowth  : pct(newCompaniesThisMonth, newCompaniesLastMonth),
          activeUsersWeek  : activeUsersThisWeekRaw.length,
          activeUsersToday : activeUsersTodayRaw.length,
        },
        roleBreakdown: roleBreakdown.map(r => ({
          role : r.role,
          count: r._count.id,
        })),
        topActiveCompanies: topCompaniesRaw.map(c => ({
          name       : topCompanyMap[c.companyId] ?? '—',
          actionCount: c._count.id,
        })),
        actionsChart: actionsLast30Raw.reverse(),
      });
    }

    // ══════════════════════════════════════════════════════════════════════════
    // COMPANY_MANAGER dashboard
    // ══════════════════════════════════════════════════════════════════════════
    const [
      totalRevenue,
      lastMonthRevenue,
      thisMonthRevenue,
      totalExpenses,
      lastMonthExpenses,
      thisMonthExpenses,
      activeOrders,
      totalClients,
      lowStockItems,
      ordersToday,
      ordersThisMonth,
      teamCounts,
      topClients,
      topTransporteurs,
      monthlyData,
      recentCommandes,
      ordersByDay,
      topProductsRaw,
      activityByUserRaw,
    ] = await Promise.all([

      // All-time revenue (completed)
      prisma.commande.aggregate({
        where: { ...where, status: 'completed' },
        _sum: { totalPrice: true },
      }),

      // Last month revenue
      prisma.commande.aggregate({
        where: { ...where, status: 'completed', date: { gte: startOfLastMonth, lte: endOfLastMonth } },
        _sum: { totalPrice: true },
      }),

      // This month revenue
      prisma.commande.aggregate({
        where: { ...where, status: 'completed', date: { gte: startOfMonth } },
        _sum: { totalPrice: true },
      }),

      // All-time expenses
      prisma.depense.aggregate({
        where,
        _sum: { amount: true },
      }),

      // Last month expenses
      prisma.depense.aggregate({
        where: { ...where, date: { gte: startOfLastMonth, lte: endOfLastMonth } },
        _sum: { amount: true },
      }),

      // This month expenses
      prisma.depense.aggregate({
        where: { ...where, date: { gte: startOfMonth } },
        _sum: { amount: true },
      }),

      // Active orders
      prisma.commande.count({
        where: { ...where, status: { in: ['pending', 'in_progress'] } },
      }),

      // Total clients
      prisma.client.count({ where }),

      // Low stock products (qty <= 40) — return the actual items
      prisma.produit.findMany({
        where: { ...where, quantity: { lte: 40 } },
        select: { id: true, productName: true, quantity: true },
        orderBy: { quantity: 'asc' },
        take: 5,
      }),

      // Orders today
      prisma.commande.count({
        where: { ...where, date: { gte: startOfToday }, status: 'completed' },
      }),

      // Orders this month
      prisma.commande.count({
        where: { ...where, date: { gte: startOfMonth }, status: 'completed' },
      }),

      // Team: count REPARTITEURs and TRANSPORTEURs
      prisma.user.groupBy({
        by: ['role'],
        where: { companyId, role: { in: ['REPARTITEUR', 'TRANSPORTEUR'] } },
        _count: { id: true },
      }),

      // Top 5 clients by revenue
      prisma.commande.groupBy({
        by: ['clientId'],
        where: { ...where, status: 'completed' },
        _sum: { totalPrice: true },
        _count: { id: true },
        orderBy: { _sum: { totalPrice: 'desc' } },
        take: 5,
      }),

      // Top 5 transporteurs by completed orders
      prisma.commande.groupBy({
        by: ['transporteurId'],
        where: { ...where, status: 'completed' },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),

      // Monthly revenue + expenses (last 6 months)
      Promise.all(
        Array.from({ length: 6 }, (_, i) => {
          const d     = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const start = new Date(d.getFullYear(), d.getMonth(), 1);
          const end   = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
          const label = d.toLocaleString('fr-TN', { month: 'short', year: '2-digit' });
          return Promise.all([
            prisma.commande.aggregate({
              where: { ...where, status: 'completed', date: { gte: start, lte: end } },
              _sum: { totalPrice: true },
            }),
            prisma.depense.aggregate({
              where: { ...where, date: { gte: start, lte: end } },
              _sum: { amount: true },
            }),
          ]).then(([rev, exp]) => ({
            month   : label,
            revenue : parseFloat((rev._sum.totalPrice || 0).toFixed(3)),
            expenses: parseFloat((exp._sum.amount     || 0).toFixed(3)),
          }));
        })
      ),

      // Recent 5 commandes
      prisma.commande.findMany({
        where,
        take: 5,
        orderBy: { date: 'desc' },
        include: {
          client     : { select: { name: true } },
          transporteur: { select: { name: true } },
        },
      }),

      // Orders per day for the last 30 days (for orders trend chart)
      Promise.all(
        Array.from({ length: 30 }, (_, i) => {
          const d     = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
          const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
          const end   = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
          const label = d.toLocaleDateString('fr-TN', { day: '2-digit', month: 'short' });
          return prisma.commande.count({
            where: { ...where, date: { gte: start, lte: end } },
          }).then(count => ({ day: label, orders: count }));
        })
      ),

      // Top 5 products by total quantity sold for this company
      prisma.commandeProduit.groupBy({
        by: ['produitId'],
        where: { commande: { companyId } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),

      // Activity by user this month (action count per user)
      prisma.auditLog.groupBy({
        by     : ['userId', 'userName'],
        where  : { companyId, createdAt: { gte: startOfMonth } },
        _count : { id: true },
        orderBy: { _count: { id: 'desc' } },
        take   : 5,
      }),
    ]);

    // Hydrate client names
    const clientIds  = topClients.map(c => c.clientId).filter(Boolean);
    const clientList = await prisma.client.findMany({
      where: { id: { in: clientIds } },
      select: { id: true, name: true },
    });
    const clientMap = Object.fromEntries(clientList.map(c => [c.id, c.name]));

    // Hydrate transporteur names
    const transporteurIds  = topTransporteurs.map(t => t.transporteurId).filter(Boolean);
    const transporteurList = await prisma.user.findMany({
      where: { id: { in: transporteurIds } },
      select: { id: true, name: true },
    });
    const transporteurMap = Object.fromEntries(transporteurList.map(u => [u.id, u.name]));

    // Hydrate product names for top products
    const topProdIds  = topProductsRaw.map(p => p.produitId).filter(Boolean);
    const topProdList = await prisma.produit.findMany({
      where: { id: { in: topProdIds } },
      select: { id: true, productName: true },
    });
    const topProdMap = Object.fromEntries(topProdList.map(p => [p.id, p.productName]));

    // Team breakdown
    const teamMap = Object.fromEntries(teamCounts.map(t => [t.role, t._count.id]));

    // % change helpers
    const pct = (current, previous) => {
      if (!previous) return current > 0 ? 100 : 0;
      return parseFloat((((current - previous) / previous) * 100).toFixed(1));
    };

    const thisMonthRev  = parseFloat((thisMonthRevenue._sum.totalPrice  || 0).toFixed(3));
    const lastMonthRev  = parseFloat((lastMonthRevenue._sum.totalPrice  || 0).toFixed(3));
    const thisMonthExp  = parseFloat((thisMonthExpenses._sum.amount     || 0).toFixed(3));
    const lastMonthExp  = parseFloat((lastMonthExpenses._sum.amount     || 0).toFixed(3));

    return res.status(200).json({
      role: 'COMPANY_MANAGER',
      kpis: {
        totalRevenue       : parseFloat((totalRevenue._sum.totalPrice || 0).toFixed(3)),
        thisMonthRevenue   : thisMonthRev,
        lastMonthRevenue   : lastMonthRev,
        revenueChange      : pct(thisMonthRev, lastMonthRev),
        totalExpenses      : parseFloat((totalExpenses._sum.amount    || 0).toFixed(3)),
        thisMonthExpenses  : thisMonthExp,
        lastMonthExpenses  : lastMonthExp,
        expensesChange     : pct(thisMonthExp, lastMonthExp),
        activeOrders,
        totalClients,
        ordersToday,
        ordersThisMonth,
        repartiteurs       : teamMap['REPARTITEUR']  || 0,
        transporteurs      : teamMap['TRANSPORTEUR'] || 0,
        lowStockCount      : lowStockItems.length,
      },
      lowStockItems,
      topClients: topClients.map(c => ({
        name      : clientMap[c.clientId] ?? '—',
        revenue   : parseFloat((c._sum.totalPrice || 0).toFixed(3)),
        orderCount: c._count.id,
      })),
      topTransporteurs: topTransporteurs.map(t => ({
        name      : transporteurMap[t.transporteurId] ?? '—',
        orderCount: t._count.id,
      })),
      monthlyChart : monthlyData.reverse(),
      ordersByDay  : ordersByDay.reverse(),
      topProducts: topProductsRaw.map(p => ({
        name    : topProdMap[p.produitId] ?? '—',
        quantity: p._sum.quantity || 0,
      })),
      recentCommandes: recentCommandes.map(c => ({
        id          : c.id,
        clientName  : c.client?.name       ?? '—',
        transporteur: c.transporteur?.name ?? '—',
        status      : c.status,
        totalPrice  : parseFloat((c.totalPrice || 0).toFixed(3)),
        date        : c.date ? c.date.toLocaleDateString('fr-TN') : '—',
      })),
      activityByUser: activityByUserRaw.map(u => ({
        name       : u.userName,
        actionCount: u._count.id,
      })),
    });

  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboard };