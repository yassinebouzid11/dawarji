import { useEffect, useState } from 'react';
import { getTransporteursDaily, getTransporteurDailyDetails } from '../services/api';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { useTranslation } from '../i18n/LanguageProvider';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtTND = (n: number) =>
  Number(n).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' DT';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ── Status badge (matches the look from other pages) ──────────────────────────
const STATUS_META: Record<string, string> = {
  pending     : 'bg-amber-100 text-amber-700',
  in_progress : 'bg-blue-100 text-blue-700',
  completed   : 'bg-emerald-100 text-emerald-700',
  cancelled   : 'bg-red-100 text-red-600',
};
const StatusBadge = ({ status }: { status: string }) => {
  const { t } = useTranslation();
  return (
    <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_META[status] ?? 'bg-slate-100 text-slate-600'}`}>
      {t(`common.orderStatus.${status}`)}
    </span>
  );
};

// Cash / Credit · {remaining} DT / Credit · Paid
const PaymentBadge = ({ c }: { c: any }) => {
  const { t } = useTranslation();
  const total     = Number(c.totalPrice ?? 0);
  const paid      = Number(c.amountPaid ?? 0);
  const remaining = +(total - paid).toFixed(3);
  if (c.paymentMode === 'credit') {
    if (remaining <= 0) {
      return <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">{t('daily.paymentCreditPaid')}</span>;
    }
    return <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">{t('daily.paymentCreditRemaining', { amount: remaining.toFixed(3) })}</span>;
  }
  return <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{t('daily.paymentCash')}</span>;
};

// ── Avatar ────────────────────────────────────────────────────────────────────
const Avatar = ({ name }: { name: string }) => {
  const initials = name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
  const colors = [
    'bg-indigo-100 text-indigo-600', 'bg-violet-100 text-violet-600',
    'bg-pink-100 text-pink-600',     'bg-amber-100 text-amber-600',
    'bg-emerald-100 text-emerald-600',
  ];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${color}`}>
      {initials}
    </div>
  );
};

// ── Stat tile (compact two-line cell) ─────────────────────────────────────────
const Stat = ({ count, total, accentTotal }: { count: number; total: number; accentTotal?: string }) => {
  const { t } = useTranslation();
  return (
    <div>
      <p className="text-xs font-semibold text-slate-700">
        {count} <span className="text-[10px] font-normal text-slate-400">{t('daily.items')}</span>
      </p>
      <p className={`text-[11px] font-medium ${accentTotal ?? 'text-slate-500'}`}>{fmtTND(total)}</p>
    </div>
  );
};

// ── Types ─────────────────────────────────────────────────────────────────────
interface SummaryRow {
  id: number;
  name: string;
  email: string;
  commandes: {
    completed:  { count: number; total: number };
    inProgress: { count: number; total: number };
    pending:    { count: number; total: number };
    cancelled:  { count: number; total: number };
  };
  ventes:   { count: number; total: number };
  depenses: { count: number; total: number };
  /** Completed-on-credit slice (excluded from revenue — client still owes). */
  creditTaken: { count: number; total: number };
  /** Credit payments this transporteur collected today (included in revenue). */
  paymentsCollected: { count: number; total: number };
  revenue: number;
  net: number;
}

// ── Page ──────────────────────────────────────────────────────────────────────
const DailySummaryPage = () => {
  const { t } = useTranslation();
  const [date, setDate] = useState(today());
  const [rows, setRows] = useState<SummaryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Client-side pagination (server returns the full list)
  const [page, setPage]   = useState(1);
  const [limit, setLimit] = useState(10);

  // Details modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [details, setDetails] = useState<any>(null);
  const [activeRow, setActiveRow] = useState<SummaryRow | null>(null);
  // Drill-down: when set, the modal shows that single item's full detail view instead of the day summary.
  const [drillDown, setDrillDown] = useState<{ type: 'commande' | 'vente' | 'depense'; data: any } | null>(null);

  // Reset to page 1 when the date changes
  useEffect(() => { setPage(1); }, [date]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getTransporteursDaily(date)
      .then(res => {
        if (cancelled) return;
        setRows(res.data?.transporteurs ?? []);
      })
      .catch(err => {
        if (cancelled) return;
        setError(err?.response?.data?.message || t('daily.loadFailed'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [date]);

  const openDetails = async (row: SummaryRow) => {
    setActiveRow(row);
    setDetails(null);
    setDrillDown(null);
    setDetailsOpen(true);
    setDetailsLoading(true);
    try {
      const res = await getTransporteurDailyDetails(row.id, date);
      setDetails(res.data);
    } catch (e: any) {
      setError(e?.response?.data?.message || t('daily.loadDetailsFailed'));
      setDetailsOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  };

  // Build the title that appears in the modal header for the current view.
  const modalTitle = !drillDown
    ? (activeRow ? `${activeRow.name} — ${date}` : t('daily.detailsFallbackTitle'))
    : drillDown.type === 'commande' ? t('daily.orderTitle', { id: drillDown.data.id })
    : drillDown.type === 'vente'    ? t('daily.saleTitle', { id: drillDown.data.id })
    : t('daily.expenseTitle', { id: drillDown.data.id });

  // KPI bar — aggregates across ALL rows, not just the current page.
  const totals = rows.reduce(
    (acc, r) => ({
      completed         : acc.completed         + r.commandes.completed.count,
      inProgress        : acc.inProgress        + r.commandes.inProgress.count,
      ventes            : acc.ventes            + r.ventes.count,
      revenue           : acc.revenue           + r.revenue,
      depenses          : acc.depenses          + r.depenses.total,
      creditTaken       : acc.creditTaken       + (r.creditTaken?.total ?? 0),
      paymentsCollected : acc.paymentsCollected + (r.paymentsCollected?.total ?? 0),
    }),
    { completed: 0, inProgress: 0, ventes: 0, revenue: 0, depenses: 0, creditTaken: 0, paymentsCollected: 0 },
  );
  const netTotal = totals.revenue - totals.depenses;

  // Client-side slice
  const pages       = Math.max(1, Math.ceil(rows.length / limit));
  const displayRows = rows.slice((page - 1) * limit, page * limit);

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{t('daily.title')}</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {t('daily.transporteurs', { count: rows.length })} · {new Date(date).toLocaleDateString('fr-TN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={date}
                 onChange={e => setDate(e.target.value)}
                 className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-700 outline-none transition cursor-pointer
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          <button onClick={() => setDate(today())}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium
                             text-slate-600 hover:bg-slate-50 transition-colors">
            {t('daily.today')}
          </button>
        </div>
      </div>

      {/* ── Aggregate KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-7 gap-3 mb-5">
        {[
          { label: t('daily.completed'),    value: totals.completed,                 sub: t('daily.subOrders'),          bg: 'bg-emerald-50 text-emerald-700' },
          { label: t('daily.inProgress'),   value: totals.inProgress,                sub: t('daily.subOrders'),          bg: 'bg-blue-50 text-blue-700' },
          { label: t('daily.directSales'),  value: totals.ventes,                    sub: t('daily.subVentes'),          bg: 'bg-violet-50 text-violet-700' },
          { label: t('daily.collected'),    value: fmtTND(totals.paymentsCollected), sub: t('daily.subCreditPayments'),  bg: 'bg-teal-50 text-teal-700' },
          { label: t('daily.revenue'),      value: fmtTND(totals.revenue),           sub: t('daily.subRevenue'),         bg: 'bg-indigo-50 text-indigo-700' },
          { label: t('daily.onCredit'),     value: fmtTND(totals.creditTaken),       sub: t('daily.subDeliveredToday'),  bg: 'bg-amber-50 text-amber-700' },
          { label: t('daily.net'),          value: fmtTND(netTotal),                 sub: t('daily.subExpenses', { amount: fmtTND(totals.depenses) }), bg: netTotal >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700' },
        ].map((k, i) => (
          <div key={i} className="bg-white rounded-2xl p-3 border border-slate-100 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{k.label}</p>
            <p className={`mt-1 inline-block px-2 py-0.5 rounded-md text-sm font-bold ${k.bg}`}>{k.value}</p>
            <p className="text-[10px] text-slate-400 mt-1">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      {/* ── Table ── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                {[
                  ['transporteur', t('daily.transporteur')],
                  ['completed', t('daily.completed')],
                  ['inProgress', t('daily.inProgress')],
                  ['directSales', t('daily.directSales')],
                  ['expenses', t('daily.expenses')],
                  ['collected', t('daily.collected')],
                  ['onCredit', t('daily.onCredit')],
                  ['revenue', t('daily.revenue')],
                  ['net', t('daily.net')],
                  ['actions', ''],
                ].map(([key, h]) => (
                  <th key={key} className="text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr><td colSpan={10} className="text-center text-slate-400 py-12">{t('common.loading')}</td></tr>
              ) : displayRows.length === 0 ? (
                <tr><td colSpan={10} className="text-center text-slate-400 py-12">{t('daily.noTransporteurs')}</td></tr>
              ) : displayRows.map(r => (
                <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={r.name} />
                      <div>
                        <p className="font-medium text-slate-800">{r.name}</p>
                        <p className="text-xs text-slate-400">{r.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Stat count={r.commandes.completed.count} total={r.commandes.completed.total} accentTotal="text-emerald-600" />
                  </td>
                  <td className="px-4 py-3">
                    <Stat count={r.commandes.inProgress.count} total={r.commandes.inProgress.total} accentTotal="text-blue-600" />
                  </td>
                  <td className="px-4 py-3">
                    <Stat count={r.ventes.count} total={r.ventes.total} accentTotal="text-violet-600" />
                  </td>
                  <td className="px-4 py-3">
                    <Stat count={r.depenses.count} total={r.depenses.total} accentTotal="text-red-500" />
                  </td>
                  <td className="px-4 py-3">
                    {r.paymentsCollected && r.paymentsCollected.count > 0
                      ? <Stat count={r.paymentsCollected.count} total={r.paymentsCollected.total} accentTotal="text-teal-600" />
                      : <span className="text-xs text-slate-300">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    {r.creditTaken && r.creditTaken.count > 0
                      ? <Stat count={r.creditTaken.count} total={r.creditTaken.total} accentTotal="text-amber-600" />
                      : <span className="text-xs text-slate-300">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm font-bold text-indigo-700">{fmtTND(r.revenue)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className={`text-sm font-bold ${r.net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {fmtTND(r.net)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openDetails(r)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                                       text-indigo-600 hover:bg-indigo-50 transition-colors ml-auto">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                      {t('daily.view')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Pagination ── */}
      <Pagination
        page={page}
        pages={pages}
        total={rows.length}
        limit={limit}
        onChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
      />

      {/* ── Details Modal ── */}
      <Modal open={detailsOpen} title={modalTitle}
             onClose={() => setDetailsOpen(false)} hideFooter>
        {/* Back button when drilled into a single item */}
        {drillDown && (
          <button onClick={() => setDrillDown(null)}
                  className="flex items-center gap-1.5 mb-4 px-2.5 py-1.5 rounded-lg text-xs font-semibold
                             text-indigo-600 hover:bg-indigo-50 transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
            {t('daily.backToSummary')}
          </button>
        )}

        {detailsLoading ? (
          <p className="text-sm text-slate-400 text-center py-8">{t('daily.loadingDetails')}</p>
        ) : !details ? null : drillDown ? (
          drillDown.type === 'commande' ? <CommandeDetailView c={drillDown.data} /> :
          drillDown.type === 'vente'    ? <VenteDetailView v={drillDown.data} />     :
                                          <DepenseDetailView d={drillDown.data} />
        ) : (
          <div className="space-y-5">
            {/* Commandes */}
            <Section title={t('daily.sectionOrders', { count: details.commandes?.length ?? 0 })} empty={t('daily.emptyOrders')}>
              {(details.commandes ?? []).map((c: any) => (
                <button key={c.id}
                        onClick={() => setDrillDown({ type: 'commande', data: c })}
                        className="w-full text-left rounded-xl border border-slate-100 bg-slate-50 p-3
                                   hover:bg-white hover:border-indigo-200 hover:shadow-sm transition-all">
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-slate-400">#{c.id}</span>
                      <span className="text-sm font-medium text-slate-700 truncate">{c.client?.name ?? '—'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <PaymentBadge c={c} />
                      <StatusBadge status={c.status} />
                    </div>
                  </div>
                  {c.client?.address && (
                    <p className="text-xs text-slate-400 mb-1.5">📍 {c.client.address}</p>
                  )}
                  {c.commandeProduits?.length > 0 && (
                    <p className="text-xs text-slate-500 mb-1.5">
                      {c.commandeProduits.map((cp: any) =>
                        `${cp.produit?.productName ?? '#' + cp.produitId} ×${cp.quantity}`
                      ).join(' · ')}
                    </p>
                  )}
                  <p className="text-sm font-semibold text-emerald-600 text-right">{fmtTND(c.totalPrice ?? 0)}</p>
                </button>
              ))}
            </Section>

            {/* Direct sales */}
            <Section title={t('daily.sectionSales', { count: details.ventes?.length ?? 0 })} empty={t('daily.emptySales')}>
              {(details.ventes ?? []).map((v: any) => (
                <button key={v.id}
                        onClick={() => setDrillDown({ type: 'vente', data: v })}
                        className="w-full text-left rounded-xl border border-slate-100 bg-slate-50 p-3
                                   hover:bg-white hover:border-violet-200 hover:shadow-sm transition-all">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-slate-700">{v.clientName}</span>
                    <span className="text-sm font-semibold text-violet-600">{fmtTND(v.totalPrice ?? 0)}</span>
                  </div>
                  {v.clientAddress && (
                    <p className="text-xs text-slate-400 mb-1">📍 {v.clientAddress}</p>
                  )}
                  {v.venteProduits?.length > 0 && (
                    <p className="text-xs text-slate-500">
                      {v.venteProduits.map((vp: any) =>
                        `${vp.produit?.productName ?? '#' + vp.produitId} ×${vp.quantity}`
                      ).join(' · ')}
                    </p>
                  )}
                </button>
              ))}
            </Section>

            {/* Credit payments collected */}
            <Section title={t('daily.sectionPayments', { count: details.payments?.length ?? 0 })} empty={t('daily.emptyPayments')}>
              {(details.payments ?? []).map((p: any) => (
                <div key={p.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3
                                          flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700">
                      {p.client?.name ?? '—'}
                      {p.commande?.id != null && (
                        <span className="ml-2 text-xs font-bold text-slate-400">{t('daily.onOrder', { id: p.commande.id })}</span>
                      )}
                    </p>
                    {p.notes && <p className="text-xs text-slate-400 mt-0.5">{p.notes}</p>}
                  </div>
                  <span className="text-sm font-semibold text-teal-700 flex-shrink-0">{fmtTND(p.amount ?? 0)}</span>
                </div>
              ))}
            </Section>

            {/* Expenses */}
            <Section title={t('daily.sectionExpenses',{count : details.depenses?.length ?? 0})} empty={t('daily.emptyExpenses')}>
              {(details.depenses ?? []).map((d: any) => (
                <button key={d.id}
                        onClick={() => setDrillDown({ type: 'depense', data: d })}
                        className="w-full text-left rounded-xl border border-slate-100 bg-slate-50 p-3
                                   flex items-start justify-between gap-3
                                   hover:bg-white hover:border-red-200 hover:shadow-sm transition-all">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{d.description || t('daily.noDescription')}</p>
                    {d.localisation && (
                      <p className="text-xs text-slate-400 mt-0.5">📍 {d.localisation}</p>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-red-500 flex-shrink-0">{fmtTND(d.amount ?? 0)}</span>
                </button>
              ))}
            </Section>

            {/* Totals strip */}
            {activeRow && (
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
                <Cell label={t('daily.revenue')}   value={fmtTND(activeRow.revenue)}                       accent="text-indigo-700 bg-indigo-50 border-indigo-100" />
                <Cell label={t('daily.collected')} value={fmtTND(activeRow.paymentsCollected?.total ?? 0)} accent="text-teal-700 bg-teal-50 border-teal-100" />
                <Cell label={t('daily.onCredit')}  value={fmtTND(activeRow.creditTaken?.total ?? 0)}       accent="text-amber-700 bg-amber-50 border-amber-100" />
                <Cell label={t('daily.expenses')}  value={fmtTND(activeRow.depenses.total)}                accent="text-red-600 bg-red-50 border-red-100" />
                <Cell label={t('daily.net')}       value={fmtTND(activeRow.net)}                           accent={activeRow.net >= 0 ? 'text-emerald-700 bg-emerald-50 border-emerald-100' : 'text-red-700 bg-red-50 border-red-100'} />
              </div>
            )}
          </div>
        )}
      </Modal>

    </div>
  );
};

// ── Local helpers ─────────────────────────────────────────────────────────────
const Section = ({ title, empty, children }: { title: string; empty: string; children: React.ReactNode }) => {
  const hasItems = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">{title}</p>
      {hasItems
        ? <div className="space-y-2">{children}</div>
        : <p className="text-xs text-slate-400 text-center py-4 bg-slate-50 rounded-xl">{empty}</p>}
    </div>
  );
};

const Cell = ({ label, value, accent }: { label: string; value: string; accent: string }) => (
  <div className={`rounded-xl border p-2.5 text-center ${accent}`}>
    <p className="text-[10px] font-semibold uppercase tracking-wider opacity-70">{label}</p>
    <p className="text-sm font-bold mt-0.5 break-all">{value}</p>
  </div>
);

// ── Meta tile inside detail views ─────────────────────────────────────────────
const Meta = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="bg-slate-50 rounded-xl p-3">
    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{label}</p>
    <div className="text-sm font-medium text-slate-800">{value ?? '—'}</div>
  </div>
);

// ── Commande full detail ──────────────────────────────────────────────────────
const CommandeDetailView = ({ c }: { c: any }) => {
  const { t } = useTranslation();
  return (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <Meta label={t('daily.metaClient')}  value={c.client?.name} />
      <Meta label={t('daily.metaStatus')}  value={<StatusBadge status={c.status} />} />
      <Meta label={t('daily.metaPayment')} value={<PaymentBadge c={c} />} />
      <Meta label={t('common.date')}    value={c.date ? new Date(c.date).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'} />
      <Meta label={t('daily.metaAddress')} value={c.client?.address} />
    </div>

    {c.description && (
      <div className="bg-slate-50 rounded-xl p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('common.description')}</p>
        <p className="text-sm text-slate-700 whitespace-pre-wrap">{c.description}</p>
      </div>
    )}

    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
        {t('daily.products', { count: c.commandeProduits?.length ?? 0 })}
      </p>
      <div className="space-y-2">
        {(c.commandeProduits ?? []).map((cp: any) => (
          <div key={cp.id}
               className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-100 bg-slate-50">
            <div>
              <p className="text-sm font-medium text-slate-800">{cp.produit?.productName ?? '—'}</p>
              <p className="text-xs text-slate-400">
                {Number(cp.unitPrice ?? 0).toFixed(3)} DT × {cp.quantity}
              </p>
            </div>
            <span className="text-sm font-semibold text-slate-700">
              {(Number(cp.unitPrice ?? 0) * cp.quantity).toFixed(3)} DT
            </span>
          </div>
        ))}
        {(!c.commandeProduits || c.commandeProduits.length === 0) && (
          <p className="text-xs text-slate-400 text-center py-4 bg-slate-50 rounded-xl">{t('daily.noProducts')}</p>
        )}
      </div>
    </div>

    <div className="flex items-center justify-between px-4 py-3 rounded-xl border border-indigo-100 bg-indigo-50">
      <span className="text-sm font-semibold text-indigo-700">{t('daily.total')}</span>
      <span className="text-base font-bold text-indigo-700">{fmtTND(c.totalPrice ?? 0)}</span>
    </div>
  </div>
  );
};

// ── Vente full detail ─────────────────────────────────────────────────────────
const VenteDetailView = ({ v }: { v: any }) => {
  const { t } = useTranslation();
  return (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <Meta label={t('daily.metaClient')}  value={v.clientName} />
      <Meta label={t('common.date')}    value={v.date ? new Date(v.date).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'} />
      <Meta label={t('daily.metaAddress')} value={v.clientAddress} />
      <Meta label={t('daily.metaUser')}    value={v.user?.name} />
    </div>

    {v.description && (
      <div className="bg-slate-50 rounded-xl p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('common.description')}</p>
        <p className="text-sm text-slate-700 whitespace-pre-wrap">{v.description}</p>
      </div>
    )}

    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
        {t('daily.products', { count: v.venteProduits?.length ?? 0 })}
      </p>
      <div className="space-y-2">
        {(v.venteProduits ?? []).map((vp: any) => (
          <div key={vp.id}
               className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-100 bg-slate-50">
            <div>
              <p className="text-sm font-medium text-slate-800">{vp.produit?.productName ?? '—'}</p>
              <p className="text-xs text-slate-400">
                {Number(vp.unitPrice ?? 0).toFixed(3)} DT × {vp.quantity}
              </p>
            </div>
            <span className="text-sm font-semibold text-slate-700">
              {(Number(vp.unitPrice ?? 0) * vp.quantity).toFixed(3)} DT
            </span>
          </div>
        ))}
        {(!v.venteProduits || v.venteProduits.length === 0) && (
          <p className="text-xs text-slate-400 text-center py-4 bg-slate-50 rounded-xl">{t('daily.noProducts')}</p>
        )}
      </div>
    </div>

    <div className="flex items-center justify-between px-4 py-3 rounded-xl border border-violet-100 bg-violet-50">
      <span className="text-sm font-semibold text-violet-700">{t('daily.total')}</span>
      <span className="text-base font-bold text-violet-700">{fmtTND(v.totalPrice ?? 0)}</span>
    </div>
  </div>
  );
};

// ── Depense full detail (mirrors the DepensesPage details modal, incl. GPS) ──
const DepenseDetailView = ({ d }: { d: any }) => {
  const { t } = useTranslation();
  return (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <Meta label={t('common.date')}     value={d.date ? new Date(d.date).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'} />
      <Meta label={t('common.amount')}   value={fmtTND(d.amount ?? 0)} />
      <Meta label={t('common.location')} value={d.localisation} />
    </div>

    {d.description && (
      <div className="bg-slate-50 rounded-xl p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('common.description')}</p>
        <p className="text-sm text-slate-700 whitespace-pre-wrap">{d.description}</p>
      </div>
    )}

    {d.latitude != null && d.longitude != null && (
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-indigo-100 bg-indigo-50">
        <div className="flex items-center gap-2 min-w-0">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366f1"
               strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500">{t('expenses.gps')}</p>
            <p className="text-xs font-mono text-indigo-700 truncate">
              {Number(d.latitude).toFixed(5)}, {Number(d.longitude).toFixed(5)}
            </p>
          </div>
        </div>
        <a href={`https://www.google.com/maps?q=${d.latitude},${d.longitude}`}
           target="_blank" rel="noopener noreferrer"
           className="flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold
                      text-white hover:opacity-90 active:scale-[0.98] transition-all"
           style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' }}>
          {t('expenses.viewOnMap')}
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/>
            <polyline points="15 3 21 3 21 9"/>
            <line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
        </a>
      </div>
    )}
  </div>
  );
};

export default DailySummaryPage;
