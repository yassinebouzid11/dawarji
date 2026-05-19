import { useState } from 'react';
import { getLogs, getCompanies } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../contexts/AuthContext';
import Table from '../components/Table';
import Pagination from '../components/Pagination';
import Modal from '../components/Modal';

// ── Action badge colours ──────────────────────────────────────────────────────
const actionMeta: Record<string, { cls: string; label: string }> = {
  LOGIN            : { cls: 'bg-blue-50   text-blue-600   border-blue-200',    label: 'Login'           },
  CREATE_USER      : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Create User'    },
  UPDATE_USER      : { cls: 'bg-amber-50  text-amber-600  border-amber-200',    label: 'Update User'     },
  DELETE_USER      : { cls: 'bg-red-50    text-red-500    border-red-200',      label: 'Delete User'     },
  CREATE_COMPANY   : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Create Company' },
  UPDATE_COMPANY   : { cls: 'bg-amber-50  text-amber-600  border-amber-200',    label: 'Update Company'  },
  DELETE_COMPANY   : { cls: 'bg-red-50    text-red-500    border-red-200',      label: 'Delete Company'  },
  CREATE_COMMANDE  : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Create Order'   },
  UPDATE_COMMANDE  : { cls: 'bg-amber-50  text-amber-600  border-amber-200',    label: 'Update Order'    },
  DELETE_COMMANDE  : { cls: 'bg-red-50    text-red-500    border-red-200',      label: 'Delete Order'    },
  CREATE_CLIENT    : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Create Client'  },
  UPDATE_CLIENT    : { cls: 'bg-amber-50  text-amber-600  border-amber-200',    label: 'Update Client'   },
  DELETE_CLIENT    : { cls: 'bg-red-50    text-red-500    border-red-200',      label: 'Delete Client'   },
  CREATE_PRODUIT   : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Create Product' },
  UPDATE_PRODUIT   : { cls: 'bg-amber-50  text-amber-600  border-amber-200',    label: 'Update Product'  },
  DELETE_PRODUIT   : { cls: 'bg-red-50    text-red-500    border-red-200',      label: 'Delete Product'  },
  CREATE_DEPENSE   : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Create Expense' },
  UPDATE_DEPENSE   : { cls: 'bg-amber-50  text-amber-600  border-amber-200',    label: 'Update Expense'  },
  DELETE_DEPENSE   : { cls: 'bg-red-50    text-red-500    border-red-200',      label: 'Delete Expense'  },
  CREATE_VENTE     : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Create Vente'   },
  UPDATE_VENTE     : { cls: 'bg-amber-50  text-amber-600  border-amber-200',    label: 'Update Vente'   },
  DELETE_VENTE     : { cls: 'bg-red-50    text-red-500    border-red-200',      label: 'Delete Vente'   },
  RESTOCK_PRODUIT  : { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: 'Restock'        },
  STOCK_RESERVE    : { cls: 'bg-blue-50    text-blue-600    border-blue-200',     label: 'Reserve Stock'  },
  STOCK_RELEASE    : { cls: 'bg-slate-50   text-slate-600   border-slate-200',    label: 'Release Stock'  },
  STOCK_CONSUME    : { cls: 'bg-violet-50  text-violet-600  border-violet-200',   label: 'Deliver Stock'  },
  STOCK_RETURN     : { cls: 'bg-amber-50   text-amber-600   border-amber-200',    label: 'Return Stock'   },
  STOCK_ADJUST     : { cls: 'bg-slate-50   text-slate-600   border-slate-200',    label: 'Adjust Stock'   },
};


const ActionBadge = ({ action }: { action: string }) => {
  const meta = actionMeta[action] ?? { cls: 'bg-slate-50 text-slate-500 border-slate-200', label: action };
  return (
    <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${meta.cls}`}>
      {meta.label}
    </span>
  );
};

// ── Role badge ────────────────────────────────────────────────────────────────
const roleMeta: Record<string, string> = {
  SUPER_ADMIN     : 'bg-violet-100 text-violet-700',
  COMPANY_MANAGER : 'bg-blue-100   text-blue-700',
  REPARTITEUR     : 'bg-amber-100  text-amber-700',
  TRANSPORTEUR    : 'bg-green-100  text-green-700',
};
const RoleBadge = ({ role }: { role: string }) => (
  <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize whitespace-nowrap ${roleMeta[role] ?? 'bg-slate-100 text-slate-600'}`}>
    {role.replace('_', ' ').toLowerCase()}
  </span>
);

// ── Avatar initials ───────────────────────────────────────────────────────────
const Avatar = ({ name }: { name: string }) => {
  const initials = name.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();
  const colors = ['bg-indigo-100 text-indigo-600','bg-violet-100 text-violet-600',
                  'bg-pink-100   text-pink-600',  'bg-amber-100  text-amber-600',
                  'bg-emerald-100 text-emerald-600'];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${color}`}>
      {initials}
    </div>
  );
};

// ── JSON diff viewer ──────────────────────────────────────────────────────────
const DiffView = ({ before, after }: { before: any; after: any }) => {
  if (!before && !after) return <p className="text-sm text-slate-400">No snapshot available.</p>;

  // Collect all keys from both objects
  const keys = Array.from(new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after  ?? {}),
  ]));

  return (
    <div className="space-y-2">
      {keys.map(k => {
        const bVal = before?.[k];
        const aVal = after?.[k];
        const changed = JSON.stringify(bVal) !== JSON.stringify(aVal);
        return (
          <div key={k} className={`rounded-xl p-3 ${changed ? 'bg-amber-50 border border-amber-100' : 'bg-slate-50'}`}>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">{k}</p>
            {before && after ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded-lg ${changed ? 'line-through text-red-400 bg-red-50' : 'text-slate-600 bg-white border border-slate-100'}`}>
                  {bVal != null ? String(bVal) : '—'}
                </span>
                {changed && (
                  <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                    <span className="text-xs px-2 py-0.5 rounded-lg font-semibold text-emerald-700 bg-emerald-50">
                      {aVal != null ? String(aVal) : '—'}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <span className="text-xs text-slate-600">
                {(before ?? after)?.[k] != null ? String((before ?? after)[k]) : '—'}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────────
const AuditPage = () => {
  const { user } = useAuth();

  const [page, setPage]         = useState(1);
  const [limit, setLimit]       = useState(10);
  const [filterAction, setFilterAction] = useState('');
  const [filterEntity, setFilterEntity] = useState('');
  const [filterCompany, setFilterCompany] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate]     = useState('');
  const [selectedLog, setSelectedLog] = useState<any>(null);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  // Company list for the SUPER_ADMIN-only company filter
  const { data: companiesData } = useFetch(
    () => (isSuperAdmin ? getCompanies() : Promise.resolve({ data: { companies: [] } } as any)),
    [isSuperAdmin]
  );
  const companies = companiesData?.companies || [];

  const { data, loading, error } = useFetch(
    () => getLogs(page, limit, filterAction || undefined, filterEntity || undefined, startDate || undefined, endDate || undefined, filterCompany || undefined),
    [page, limit, filterAction, filterEntity, startDate, endDate, filterCompany]
  );

  const logs       = data?.logs       || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  const hasFilters = filterAction || filterEntity || filterCompany || startDate || endDate;

  const clearFilters = () => {
    setFilterAction('');
    setFilterEntity('');
    setFilterCompany('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const entities = ['Commande','Client','Produit','Depense','User','Company','Vente','Auth'];
  const actions  = Object.keys( actionMeta);


  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Audit Logs</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Auto-deleted after 60 days
          </p>
        </div>
        {/* Info chip */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-100 self-start sm:self-auto">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span className="text-xs font-medium text-indigo-600">Read-only — click any row to see details</span>
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-wrap gap-3 mb-5">

        {/* Action filter */}
        <select
          value={filterAction}
          onChange={e => { setFilterAction(e.target.value); setPage(1); }}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700
                     outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        >
          <option value="">All actions</option>
          { actions.map(a => (
                <option key={a} value={a}>{actionMeta[a].label}</option>
              ))}
        </select>

        {/* Entity filter */}
        <select
          value={filterEntity}
          onChange={e => { setFilterEntity(e.target.value); setPage(1); }}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700
                     outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        >
          <option value="">All entities</option>
          {entities.map(e => <option key={e} value={e}>{e}</option>)}
        </select>

        {/* Company filter — SUPER_ADMIN only */}
        {isSuperAdmin && (
          <select
            value={filterCompany}
            onChange={e => { setFilterCompany(e.target.value); setPage(1); }}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700
                       outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">All companies</option>
            {companies.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}

        {/* Date range */}
        <input
          type="date" value={startDate}
          onChange={e => { setStartDate(e.target.value); setPage(1); }}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700
                     outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
        <input
          type="date" value={endDate}
          onChange={e => { setEndDate(e.target.value); setPage(1); }}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700
                     outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />

        {/* Clear */}
        {hasFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200
                       text-sm text-slate-500 hover:bg-slate-50 transition-colors"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
            Clear
          </button>
        )}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* ── Table ── */}
      <Table
        data={logs}
        loading={loading}
        onDetails={(log: any) => setSelectedLog(log)}
        columns={[
          {
            key: 'userName', label: 'User',
            render: (l: any) => (
              <div className="flex items-center gap-3">
                <Avatar name={l.userName} />
                <div>
                  <p className="font-medium text-slate-800 text-sm">{l.userName}</p>
                  <RoleBadge role={l.userRole} />
                </div>
              </div>
            ),
          },
          {
            key: 'action', label: 'Action',
            render: (l: any) => <ActionBadge action={l.action} />,
          },
          {
            key: 'entity', label: 'Entity',
            render: (l: any) => (
              <div>
                <span className="text-sm text-slate-700 font-medium">{l.entity}</span>
              </div>
            ),
          },
          // Company column — only visible to SUPER_ADMIN
          ...(user?.role === 'SUPER_ADMIN' ? [{
            key: 'company', label: 'Company',
            render: (l: any) => (
              <span className="text-sm text-slate-600">{l.company?.name ?? <span className="text-slate-300">—</span>}</span>
            ),
          }] : []),
          {
            key: 'ip', label: 'IP',
            render: (l: any) => (
              <span className="text-xs font-mono text-slate-400">{l.ip || '—'}</span>
            ),
          },
          {
            key: 'createdAt', label: 'Date',
            render: (l: any) => (
              <div>
                <p className="text-xs text-slate-600">
                  {new Date(l.createdAt).toLocaleDateString('fr-TN')}
                </p>
                <p className="text-[10px] text-slate-400">
                  {new Date(l.createdAt).toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            ),
          },
        ]}
      />

      {/* ── Pagination ── */}
      <Pagination
        page={pagination.page}
        pages={pagination.pages}
        total={pagination.total}
        limit={limit}
        onChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
      />

      {/* ── Detail Modal ── */}
      <Modal
        open={!!selectedLog}
        title="Log Entry Details"
        onClose={() => setSelectedLog(null)}
        onSubmit={() => setSelectedLog(null)}
        hideFooter={true}
      >
        {selectedLog && (
          <div className="space-y-4">

            {/* Meta row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">User</p>
                <p className="text-sm font-medium text-slate-800">{selectedLog.userName}</p>
                <RoleBadge role={selectedLog.userRole} />
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Action</p>
                <ActionBadge action={selectedLog.action} />
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Entity</p>
                <p className="text-sm font-medium text-slate-700">
                  {selectedLog.entity}
                  {selectedLog.entityId && <span className="ml-1 text-xs text-slate-400 font-mono">#{selectedLog.entityId}</span>}
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Date & Time</p>
                <p className="text-sm text-slate-700">
                  {new Date(selectedLog.createdAt).toLocaleDateString('fr-TN')}
                </p>
                <p className="text-xs text-slate-400">
                  {new Date(selectedLog.createdAt).toLocaleTimeString('fr-TN')}
                </p>
              </div>
              {selectedLog.ip && (
                <div className="bg-slate-50 rounded-xl p-3 col-span-2">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">IP Address</p>
                  <p className="text-sm font-mono text-slate-700">{selectedLog.ip}</p>
                </div>
              )}
              {selectedLog.company && (
                <div className="bg-slate-50 rounded-xl p-3 col-span-2">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Company</p>
                  <p className="text-sm font-medium text-slate-700">{selectedLog.company.name}</p>
                </div>
              )}
            </div>

            {/* Before / After diff */}
            {(selectedLog.before || selectedLog.after) && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wider">
                  {selectedLog.before && selectedLog.after ? 'Changes (before → after)' : selectedLog.after ? 'Created with' : 'Deleted record'}
                </p>
                <DiffView before={selectedLog.before} after={selectedLog.after} />
              </div>
            )}
          </div>
        )}
      </Modal>

    </div>
  );
};

export default AuditPage;