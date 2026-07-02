import { useEffect, useState } from 'react';
import { getCreditClients, getClientCredit, recordPayment, recordBulkPayment } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import { useTranslation } from '../i18n/LanguageProvider';

const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';

const fmtTND = (n: number) =>
  Number(n).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' DT';

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-TN') : '—';

const statusMeta: Record<string, string> = {
  pending     : 'bg-amber-100  text-amber-700',
  in_progress : 'bg-blue-100   text-blue-700',
  completed   : 'bg-emerald-100 text-emerald-700',
  cancelled   : 'bg-red-100    text-red-600',
};

const CreditPage = () => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [toast, setToast]   = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const { data, loading, error, refetch } = useFetch(
    () => getCreditClients(search || undefined),
    [search],
  );

  const clients = data?.clients || [];
  const totals  = data?.totals  || { clients: 0, ordersCount: 0, totalTaken: 0, totalPaid: 0, outstanding: 0 };

  // Drill-down
  const [activeClientId, setActiveClientId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const openClient = async (clientId: number) => {
    setActiveClientId(clientId);
    setDetailLoading(true);
    setDetail(null);
    try {
      const r = await getClientCredit(clientId);
      setDetail(r.data);
    } catch (e: any) {
      setToast({ msg: e?.response?.data?.message || t('credit.loadFailed'), type: 'error' });
      setActiveClientId(null);
    } finally {
      setDetailLoading(false);
    }
  };
  const closeClient = () => { setActiveClientId(null); setDetail(null); };

  // Record-payment modal (single commande)
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes]   = useState('');
  const [paying, setPaying]       = useState(false);

  // Bulk-payment modal — distributes one amount FIFO across the client's credit
  const [bulkOpen,   setBulkOpen]   = useState(false);
  const [bulkAmount, setBulkAmount] = useState('');
  const [bulkNotes,  setBulkNotes]  = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const openBulk = () => {
    setBulkAmount(((detail?.totals?.outstanding ?? 0) as number).toFixed(3));
    setBulkNotes('');
    setBulkOpen(true);
  };

  const submitBulk = async () => {
    if (!activeClientId) return;
    const amt = parseFloat(bulkAmount);
    if (!(amt > 0)) {
      setToast({ msg: t('credit.enterPositiveAmount'), type: 'error' });
      return;
    }
    setBulkSubmitting(true);
    try {
      const r = await recordBulkPayment(activeClientId, amt, bulkNotes || undefined);
      const { allocations, settledCount } = r.data;
      setToast({
        msg : t('credit.paymentRecordedBulk', {
          count: allocations.length,
          settled: settledCount ? t('credit.settledSuffix', { count: settledCount }) : '',
        }),
        type: 'success',
      });
      setBulkOpen(false);
      await openClient(activeClientId);
      refetch();
    } catch (err: any) {
      setToast({ msg: err?.response?.data?.message || t('credit.recordFailed'), type: 'error' });
    } finally {
      setBulkSubmitting(false);
    }
  };

  // Mirror the backend FIFO allocation for the live preview.
  const previewAllocations = (amount: number, list: any[]) => {
    const sorted = [...(list || [])]
      .filter(c => +((c.totalPrice ?? 0) - (c.amountPaid ?? 0)).toFixed(3) > 0)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const out: Array<{ id: number; applied: number; remaining: number; settled: boolean }> = [];
    let leftover = amount;
    for (const c of sorted) {
      if (leftover <= 0) break;
      const rem     = +((c.totalPrice ?? 0) - (c.amountPaid ?? 0)).toFixed(3);
      const applied = Math.min(rem, leftover);
      out.push({ id: c.id, applied: +applied.toFixed(3), remaining: rem, settled: applied + 1e-6 >= rem });
      leftover = +(leftover - applied).toFixed(3);
    }
    return { allocations: out, leftover: +leftover.toFixed(3) };
  };

  const openPay = (commande: any) => {
    setPayTarget(commande);
    setPayAmount(String(((commande.totalPrice ?? 0) - (commande.amountPaid ?? 0)).toFixed(3)));
    setPayNotes('');
  };

  const submitPayment = async () => {
    if (!payTarget) return;
    const amt = parseFloat(payAmount);
    if (!(amt > 0)) {
      setToast({ msg: t('credit.enterPositiveAmount'), type: 'error' });
      return;
    }
    setPaying(true);
    try {
      await recordPayment(payTarget.id, amt, payNotes || undefined);
      setToast({ msg: t('credit.paymentRecorded'), type: 'success' });
      setPayTarget(null);
      // Refresh both the drill-down and the outer list.
      if (activeClientId) await openClient(activeClientId);
      refetch();
    } catch (err: any) {
      setToast({ msg: err?.response?.data?.message || t('credit.recordFailed'), type: 'error' });
    } finally {
      setPaying(false);
    }
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">{t('credit.title')}</h1>
        <p className="text-sm text-slate-400 mt-0.5">{t('credit.subtitle')}</p>
      </div>

      {/* KPI bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {[
          { label: t('credit.kpiOutstanding'), value: fmtTND(totals.outstanding), bg: 'bg-amber-50 text-amber-700' },
          { label: t('credit.kpiOnCredit'),    value: fmtTND(totals.totalTaken),  bg: 'bg-indigo-50 text-indigo-700' },
          { label: t('credit.kpiPaidBack'),    value: fmtTND(totals.totalPaid),   bg: 'bg-emerald-50 text-emerald-700' },
          { label: t('credit.kpiClients'),     value: totals.clients,             bg: 'bg-slate-50 text-slate-700', sub: t('credit.kpiOrders', { count: totals.ordersCount }) },
        ].map((k, i) => (
          <div key={i} className="bg-white rounded-2xl p-3 border border-slate-100 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{k.label}</p>
            <p className={`mt-1 inline-block px-2 py-0.5 rounded-md text-sm font-bold ${k.bg}`}>{k.value}</p>
            {k.sub && <p className="text-[10px] text-slate-400 mt-1">{k.sub}</p>}
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="15" height="15"
               viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
               strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input type="text" placeholder={t('credit.searchPlaceholder')} value={search}
                 onChange={e => setSearch(e.target.value)}
                 className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-700 placeholder:text-slate-400 outline-none transition
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                {[
                  ['client', t('credit.colClient')],
                  ['orders', t('credit.colOrders')],
                  ['taken', t('credit.colTaken')],
                  ['paid', t('credit.colPaid')],
                  ['outstanding', t('credit.colOutstanding')],
                  ['lastPayment', t('credit.colLastPayment')],
                  ['actions', ''],
                ].map(([key, h]) => (
                  <th key={key} className="text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr><td colSpan={7} className="text-center text-slate-400 py-12">{t('common.loading')}</td></tr>
              ) : clients.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-slate-400 py-12">
                  {t('credit.empty')}
                </td></tr>
              ) : clients.map((c: any) => (
                <tr key={c.clientId} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{c.name}</p>
                    <p className="text-xs text-slate-400">{c.phone || c.email || '—'}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 font-semibold">{c.ordersCount}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{fmtTND(c.totalTaken)}</td>
                  <td className="px-4 py-3 text-xs text-emerald-700">{fmtTND(c.totalPaid)}</td>
                  <td className="px-4 py-3">
                    {c.outstanding > 0 ? (
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                        {fmtTND(c.outstanding)}
                      </span>
                    ) : (
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
                        {t('credit.settled')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(c.lastPaymentAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openClient(c.clientId)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                         bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors">
                      {t('credit.details')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drill-down modal */}
      <Modal
        open={!!activeClientId}
        title={detail?.client ? t('credit.historyTitle', { name: detail.client.name }) : t('credit.loading')}
        onClose={closeClient}
        hideFooter
      >
        {detailLoading ? (
          <p className="text-sm text-slate-400 text-center py-8">{t('credit.loading')}</p>
        ) : !detail ? null : (
          <div className="space-y-4">
            {/* Per-client totals */}
            <div className="grid grid-cols-3 gap-2">
              <Cell label={t('credit.cellTaken')}       value={fmtTND(detail.totals.totalTaken)} accent="text-indigo-700 bg-indigo-50 border-indigo-100" />
              <Cell label={t('credit.cellPaid')}        value={fmtTND(detail.totals.totalPaid)}  accent="text-emerald-700 bg-emerald-50 border-emerald-100" />
              <Cell label={t('credit.cellOutstanding')} value={fmtTND(detail.totals.outstanding)} accent="text-amber-700 bg-amber-50 border-amber-100" />
            </div>

            {/* Bulk-payment trigger — FIFO across all of this client's credit */}
            {detail.totals.outstanding > 0 && (
              <button onClick={openBulk}
                      className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl
                                 text-sm font-semibold text-white transition-all
                                 hover:opacity-90 active:scale-[0.98]"
                      style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/>
                </svg>
                {t('credit.recordPayment')}
                <span className="ml-auto text-xs opacity-80">{t('credit.outstandingSuffix', { amount: fmtTND(detail.totals.outstanding) })}</span>
              </button>
            )}

            {/* Commandes list */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {t('credit.creditOrders', { count: detail.commandes.length })}
              </p>
              <div className="space-y-3">
                {detail.commandes.map((c: any) => (
                  <div key={c.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-slate-400">#{c.id}</span>
                        <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusMeta[c.status] ?? 'bg-slate-100 text-slate-600'}`}>
                          {t(`common.orderStatus.${c.status}`)}
                        </span>
                        <span className="text-[10px] text-slate-400">{fmtDate(c.date)}</span>
                      </div>
                      {c.remaining > 0 ? (
                        <button onClick={() => openPay(c)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' }}>
                          {t('credit.payment')}
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold text-emerald-700">{t('credit.paid')}</span>
                      )}
                    </div>
                    <div className="flex gap-4 text-[11px] text-slate-500">
                      <span>{t('credit.total')} <span className="font-semibold text-slate-700">{fmtTND(c.totalPrice ?? 0)}</span></span>
                      <span>{t('credit.paid')} <span className="font-semibold text-emerald-700">{fmtTND(c.amountPaid ?? 0)}</span></span>
                      <span>{t('credit.remaining')} <span className={`font-semibold ${c.remaining > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{fmtTND(c.remaining)}</span></span>
                    </div>
                    {c.payments?.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-200 space-y-1">
                        {c.payments.map((p: any) => (
                          <div key={p.id} className="flex justify-between text-[11px] text-slate-500">
                            <span>{fmtDate(p.date)} · {p.user?.name ?? '—'}{p.notes ? ` · ${p.notes}` : ''}</span>
                            <span className="font-semibold text-emerald-700">{fmtTND(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {detail.commandes.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4 bg-slate-50 rounded-xl">{t('credit.noCreditOrders')}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Record payment modal */}
      <Modal
        open={!!payTarget}
        title={payTarget ? t('credit.recordTitleOrder', { id: payTarget.id }) : ''}
        onClose={() => setPayTarget(null)}
        onSubmit={submitPayment}
        loading={paying}
        submitLabel={t('credit.record')}
      >
        {payTarget && (
          <div className="space-y-3">
            <div className="bg-slate-50 rounded-xl p-3 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">{t('credit.total')}</span><span className="font-semibold">{fmtTND(payTarget.totalPrice ?? 0)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{t('credit.paid')}</span><span className="font-semibold text-emerald-700">{fmtTND(payTarget.amountPaid ?? 0)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{t('credit.remaining')}</span><span className="font-semibold text-amber-700">{fmtTND((payTarget.totalPrice ?? 0) - (payTarget.amountPaid ?? 0))}</span></div>
            </div>
            <div>
              <label className={labelCls}>{t('credit.amountLabel')}</label>
              <input type="number" min="0.001" step="0.001" className={inputCls}
                     value={payAmount} onChange={e => setPayAmount(e.target.value)} autoFocus />
            </div>
            <div>
              <label className={labelCls}>{t('credit.notesOptional')}</label>
              <input type="text" className={inputCls} placeholder={t('credit.notesPlaceholderCash')}
                     value={payNotes} onChange={e => setPayNotes(e.target.value)} />
            </div>
          </div>
        )}
      </Modal>

      {/* Bulk-payment modal — distributes one amount across multiple credit orders (FIFO) */}
      <Modal
        open={bulkOpen}
        title={detail?.client ? t('credit.recordTitleClient', { name: detail.client.name }) : t('credit.recordTitleGeneric')}
        onClose={() => setBulkOpen(false)}
        onSubmit={submitBulk}
        loading={bulkSubmitting}
        submitLabel={t('credit.record')}
      >
        {bulkOpen && detail && (
          <div className="space-y-3">
            <div className="bg-slate-50 rounded-xl p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">{t('credit.cellOutstanding')}</span>
                <span className="font-semibold text-amber-700">{fmtTND(detail.totals.outstanding)}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">{t('credit.appliedOldest')}</p>
            </div>

            <div>
              <label className={labelCls}>{t('credit.amountLabel')}</label>
              <input type="number" min="0.001" step="0.001" className={inputCls}
                     value={bulkAmount} onChange={e => setBulkAmount(e.target.value)} autoFocus />
            </div>

            {/* Live FIFO preview */}
            {(() => {
              const amt = parseFloat(bulkAmount);
              if (!(amt > 0)) return null;
              const { allocations, leftover } = previewAllocations(amt, detail.commandes);
              return (
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    {t('credit.willBeApplied')}
                  </p>
                  {allocations.length === 0 ? (
                    <p className="text-xs text-slate-500">{t('credit.nothingAllocate')}</p>
                  ) : (
                    <div className="space-y-1">
                      {allocations.map(a => (
                        <div key={a.id} className="flex items-center justify-between text-xs">
                          <span className="text-slate-700 font-semibold">
                            #{a.id}
                            {a.settled && <span className="ml-2 text-[10px] font-bold text-emerald-700">{t('credit.settledTag')}</span>}
                          </span>
                          <span className="text-slate-800 font-bold">
                            {fmtTND(a.applied)}
                            {!a.settled && <span className="ml-1 font-normal text-slate-400">/ {fmtTND(a.remaining)}</span>}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {leftover > 0 && (
                    <p className="mt-2 text-[11px] font-semibold text-red-600">
                      {t('credit.exceeds', { amount: fmtTND(leftover) })}
                    </p>
                  )}
                </div>
              );
            })()}

            <div>
              <label className={labelCls}>{t('credit.notesOptional')}</label>
              <input type="text" className={inputCls} placeholder={t('credit.bulkNotesPlaceholder')}
                     value={bulkNotes} onChange={e => setBulkNotes(e.target.value)} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

const Cell = ({ label, value, accent }: { label: string; value: string; accent: string }) => (
  <div className={`rounded-xl border p-2.5 text-center ${accent}`}>
    <p className="text-[10px] font-semibold uppercase tracking-wider opacity-70">{label}</p>
    <p className="text-sm font-bold mt-0.5 break-all">{value}</p>
  </div>
);

export default CreditPage;
