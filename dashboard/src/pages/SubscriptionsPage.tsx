import { useMemo, useState } from 'react';
import { listSubscriptions, startTrial, extendSubscription, cancelSubscription } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';

const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white`;
const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';

const statusMeta: Record<string, { label: string; cls: string }> = {
  trial    : { label: 'Trial',     cls: 'bg-blue-100   text-blue-700'   },
  active   : { label: 'Active',    cls: 'bg-emerald-100 text-emerald-700'},
  grace    : { label: 'Grace',     cls: 'bg-amber-100  text-amber-700'  },
  expired  : { label: 'Expired',   cls: 'bg-red-100    text-red-600'    },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-200  text-slate-700'  },
  missing  : { label: 'None',      cls: 'bg-slate-100  text-slate-500'  },
};

const StatusBadge = ({ status }: { status: string }) => {
  const meta = statusMeta[status] ?? statusMeta.missing;
  return (
    <span className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${meta.cls}`}>
      {meta.label}
    </span>
  );
};

const SubscriptionsPage = () => {
  const { data, loading, error, refetch } = useFetch(listSubscriptions);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // Action modal
  type Action = 'trial' | 'extend';
  const [action, setAction] = useState<{ kind: Action; row: any } | null>(null);
  const [days, setDays]     = useState('14');
  const [notes, setNotes]   = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Filters + client-side pagination (backend returns the full list)
  const [search, setSearch]           = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage]               = useState(1);
  const [limit, setLimit]             = useState(10);

  const companies = data?.companies || [];

  const filtered = useMemo(() => companies.filter((c: any) => {
    const status = c.subscription?.status ?? 'missing';
    const matchName = c.name?.toLowerCase().includes(search.toLowerCase())
                   || c.email?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter ? status === statusFilter : true;
    return matchName && matchStatus;
  }), [companies, search, statusFilter]);

  const total     = filtered.length;
  const pages     = Math.max(1, Math.ceil(total / limit));
  const paginated = filtered.slice((page - 1) * limit, page * limit);
  const hasFilters = !!(search || statusFilter);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const openAction = (kind: Action, row: any) => {
    setAction({ kind, row });
    setDays(kind === 'trial' ? '14' : '30');
    setNotes('');
  };

  const submitAction = async () => {
    if (!action) return;
    const n = parseInt(days, 10);
    if (!Number.isInteger(n) || n <= 0) {
      showToast('Days must be a positive integer', 'error');
      return;
    }
    setSubmitting(true);
    try {
      if (action.kind === 'trial') {
        await startTrial(action.row.id, n);
        showToast(`Trial started for ${action.row.name}`);
      } else {
        await extendSubscription(action.row.id, { days: n, notes: notes || undefined });
        showToast(`Subscription extended by ${n} days`);
      }
      setAction(null);
      refetch();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Action failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (row: any) => {
    if (!row.subscription?.id) return;
    if (!confirm(`Cancel subscription for ${row.name}? They'll be blocked immediately.`)) return;
    try {
      await cancelSubscription(row.subscription.id);
      showToast('Subscription cancelled');
      refetch();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Cancel failed', 'error');
    }
  };

  const fmtDate = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString('fr-TN') : '—';

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Subscriptions</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          One subscription per company — start a trial or extend manually.
        </p>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      {/* ── Filters ── */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="15" height="15"
               viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
               strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input type="text" placeholder="Search by company or email…" value={search}
                 onChange={e => { setSearch(e.target.value); setPage(1); }}
                 className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-700 placeholder:text-slate-400 outline-none transition
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        </div>

        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-600
                           outline-none cursor-pointer transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">
          <option value="">All statuses</option>
          {Object.entries(statusMeta).map(([key, { label }]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>

        {hasFilters && (
          <button onClick={() => { setSearch(''); setStatusFilter(''); setPage(1); }}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200
                             text-sm text-slate-500 hover:bg-slate-50 transition-colors self-start">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
            Clear
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                {['Company', 'Status', 'Ends', 'Days left', 'Notes', ''].map(h => (
                  <th key={h} className="text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr><td colSpan={6} className="text-center text-slate-400 py-12">Loading…</td></tr>
              ) : paginated.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-slate-400 py-12">
                  {hasFilters ? 'No companies match your filters.' : 'No companies.'}
                </td></tr>
              ) : paginated.map((c: any) => {
                const sub = c.subscription;
                const status = sub?.status ?? 'missing';
                return (
                  <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{c.name}</p>
                      <p className="text-xs text-slate-400">{c.email}</p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={status} /></td>
                    <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(sub?.endsAt)}</td>
                    <td className="px-4 py-3 text-xs text-slate-700 font-semibold">
                      {sub ? `${sub.daysLeft}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-[220px] truncate">
                      {sub?.notes || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end flex-wrap">
                        {!sub && (
                          <button onClick={() => openAction('trial', c)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50">
                            Start trial
                          </button>
                        )}
                        <button onClick={() => openAction('extend', c)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' }}>
                          {sub && (status === 'active' || status === 'trial') ? 'Extend' : 'Activate'}
                        </button>
                        {sub && status !== 'cancelled' && (
                          <button onClick={() => handleCancel(c)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50">
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Pagination ── */}
      <Pagination
        page={page} pages={pages} total={total} limit={limit}
        onChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
      />

      <Modal
        open={!!action}
        title={action?.kind === 'trial' ? `Start trial — ${action?.row?.name}` : `Extend / activate — ${action?.row?.name}`}
        onClose={() => setAction(null)}
        onSubmit={submitAction}
        loading={submitting}
        submitLabel={action?.kind === 'trial' ? 'Start trial' : 'Apply'}
      >
        <div>
          <label className={labelCls}>Days</label>
          <input type="number" min={1} className={inputCls} value={days}
                 onChange={e => setDays(e.target.value)} />
          <p className="text-[11px] text-slate-400 mt-1.5">
            {action?.kind === 'trial'
              ? 'A fresh trial overrides any current subscription.'
              : 'Adds these days on top of the current end date (or starts from today if expired).'}
          </p>
        </div>
        {action?.kind === 'extend' && (
          <div>
            <label className={labelCls}>Notes (optional)</label>
            <input type="text" className={inputCls} placeholder="e.g. bank transfer 19/05/2026"
                   value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SubscriptionsPage;
