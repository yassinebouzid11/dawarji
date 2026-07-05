import { useState, useRef, useEffect } from 'react';
import {
  getCommandes, createCommande, updateCommande, deleteCommande,
  getClients, getUsers, getProduits,
} from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';
import { diff } from '../utils/diff';
import { useTranslation } from '../i18n/LanguageProvider';
import FieldError from '../components/FieldError';

// ── Styles ────────────────────────────────────────────────────────────────────
const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const selectCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition cursor-pointer
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white`;
const textareaCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition resize-none
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ── Status badge ──────────────────────────────────────────────────────────────
// Badge colour per status; labels come from the locale files (common.orderStatus).
const statusCls: Record<string, string> = {
  pending     : 'bg-amber-100  text-amber-700',
  in_progress : 'bg-blue-100   text-blue-700',
  completed   : 'bg-emerald-100 text-emerald-700',
  cancelled   : 'bg-red-100    text-red-600',
};
const statusKeys = Object.keys(statusCls);

const StatusBadge = ({ status }: { status: string }) => {
  const { t } = useTranslation();
  const cls = statusCls[status] ?? 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${cls}`}>
      {statusKeys.includes(status) ? t(`common.orderStatus.${status}`) : status}
    </span>
  );
};

// ── Searchable dropdown ───────────────────────────────────────────────────────
interface SearchDropdownProps {
  value: string;
  onChange: (val: string) => void;
  options: { id: number; label: string }[];
  placeholder: string;
}

const SearchDropdown = ({ value, onChange, options, placeholder }: SearchDropdownProps) => {
  const { t } = useTranslation();
  const [query, setQuery]   = useState('');
  const [open, setOpen]     = useState(false);
  const ref                 = useRef<HTMLDivElement>(null);
  const selected            = options.find(o => String(o.id) === value);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="relative" ref={ref}>
      <input
        type="text"
        className={inputCls}
        placeholder={placeholder}
        value={open ? query : (selected?.label ?? '')}
        onFocus={() => { setQuery(''); setOpen(true); }}
        onChange={e => { setQuery(e.target.value); setOpen(true); }}
      />
      {open && (
        <div className="absolute top-full left-0 right-0 z-20 mt-1.5 max-h-44 overflow-y-auto
                        rounded-xl border border-slate-200 bg-white shadow-lg">
          {filtered.length === 0
            ? <p className="px-4 py-3 text-sm text-slate-400">{t('commandes.noResults')}</p>
            : filtered.map(o => (
              <button key={o.id} type="button"
                      onClick={() => { onChange(String(o.id)); setOpen(false); setQuery(''); }}
                      className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-indigo-50
                        ${String(o.id) === value ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-700'}`}>
                {o.label}
              </button>
            ))
          }
        </div>
      )}
    </div>
  );
};

// ── Product line item ─────────────────────────────────────────────────────────
interface ProduitLine { produitId: number; quantity: number; }

const ProduitLineItem = ({
  item, index, produits, onChange, onRemove,
}: {
  item: ProduitLine; index: number;
  produits: any[]; onChange: (i: number, val: ProduitLine) => void; onRemove: (i: number) => void;
}) => {
  const { t } = useTranslation();
  const selected = produits.find(p => p.id === item.produitId);
  const options  = produits.map(p => ({ id: p.id, label: `${p.productName} — ${Number(p.unitPrice).toFixed(3)} DT` }));

  return (
    <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
      <div className="flex-1 min-w-0">
        <SearchDropdown
          value={item.produitId ? String(item.produitId) : ''}
          onChange={val => onChange(index, { ...item, produitId: parseInt(val) })}
          options={options}
          placeholder={t('commandes.searchProduct')}
        />
      </div>
      <div className="w-20 flex-shrink-0">
        <input
          type="number" min={1}
          value={item.quantity}
          onChange={e => onChange(index, { ...item, quantity: parseInt(e.target.value) || 1 })}
          className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                     text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 text-center"
          placeholder={t('commandes.qty')}
        />
      </div>
      {selected && (
        <div className="flex-shrink-0 text-xs text-slate-500 pt-3 min-w-[60px] text-right">
          {(Number(selected.unitPrice) * item.quantity).toFixed(3)} DT
        </div>
      )}
      <button type="button" onClick={() => onRemove(index)}
              className="flex-shrink-0 p-2 rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors mt-0.5">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────────
const CommandesPage = () => {
  const { t } = useTranslation();
  const [page, setPage]               = useState(1);
  const [limit, setLimit]             = useState(10);
  const [startDate, setStartDate]     = useState('');
  const [endDate, setEndDate]         = useState('');
  const [clientFilter, setClientFilter]           = useState('');
  const [transporteurFilter, setTransporteurFilter] = useState('');
  const [modalOpen, setModalOpen]     = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingCommande, setEditing] = useState<any>(null);
  const [detailsCommande, setDetails] = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const emptyForm = {
    clientId: '', transporteurId: '',
    produits: [] as ProduitLine[],
    description: '', status: 'pending',
    date: todayISO(),
    paymentMode: 'cash' as 'cash' | 'credit',
  };
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const originalFormData = useRef(emptyForm);

  // Data fetches
  const { data: commandesData, loading, error, refetch } = useFetch(
    () => getCommandes(page, limit, startDate || undefined, endDate || undefined, clientFilter || undefined, transporteurFilter || undefined),
    [page, limit, startDate, endDate, clientFilter, transporteurFilter]
  );
  const { data: clientsData }  = useFetch(() => getClients(1, 10000));
  const { data: usersData }    = useFetch(getUsers);
  const { data: produitsData } = useFetch(() => getProduits(1, 10000));

  const commandes    = commandesData?.commandes   || [];
  const pagination   = commandesData?.pagination  || { page: 1, pages: 1, total: 0 };
  const clients      = clientsData?.clients       || [];
  const transporteurs = (usersData?.users || []).filter((u: any) => u.role === 'TRANSPORTEUR');
  const produits     = produitsData?.produits     || [];
  const hasFilters   = !!(startDate || endDate || clientFilter || transporteurFilter);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const clearFilters = () => {
    setStartDate(''); setEndDate('');
    setClientFilter(''); setTransporteurFilter('');
    setPage(1);
  };

  const openAdd = () => {
    setEditing(null);
    setFormData(emptyForm);
    originalFormData.current = emptyForm;
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    const data = {
      clientId      : String(c.clientId),
      transporteurId: String(c.transporteurId),
      produits      : c.commandeProduits?.map((cp: any) => ({ produitId: cp.produitId, quantity: cp.quantity })) || [],
      description   : c.description || '',
      status        : c.status,
      date          : c.dateISO || todayISO(),
      paymentMode   : (c.paymentMode === 'credit' ? 'credit' : 'cash') as 'cash' | 'credit',
    };
    setFormData(data);
    originalFormData.current = data;
    setErrors({});
    setModalOpen(true);
  };

  // Mirrors commandeSchema: clientId + transporteurId required, produits >=1
  // and each line needs a produitId. Quantity min is enforced by ProduitLineItem
  // (input min=1), but we defend it here anyway.
  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.clientId)       e.clientId       = t('validation.selectClient');
    if (!formData.transporteurId) e.transporteurId = t('validation.selectTransporteur');
    if (formData.produits.length === 0) {
      e.produits = t('validation.atLeastOneProduct');
    } else if (formData.produits.some(p => !p.produitId)) {
      e.produits = t('validation.eachLineNeedsProduct');
    } else if (formData.produits.some(p => !p.quantity || p.quantity < 1)) {
      e.produits = t('validation.quantityMin1');
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const totalPrice = formData.produits.reduce((sum, item) => {
    const p = produits.find((p: any) => p.id === item.produitId);
    return sum + (p ? Number(p.unitPrice) * item.quantity : 0);
  }, 0);

  const updateProduitLine = (i: number, val: ProduitLine) => {
    const next = [...formData.produits];
    next[i] = val;
    setFormData({ ...formData, produits: next });
  };

  const removeProduitLine = (i: number) =>
    setFormData({ ...formData, produits: formData.produits.filter((_, idx) => idx !== i) });

  const addProduitLine = () =>
    setFormData({ ...formData, produits: [...formData.produits, { produitId: 0, quantity: 1 }] });

  const handleSubmit = async () => {
    if (!validate()) return;
    setFormLoading(true);
    try {
      if (editingCommande) {
        // diff against original. clientId / transporteurId need to be sent as
        // numbers when included (backend expects parseInt'd values).
        const changes: any = diff(originalFormData.current, formData);
        if ('clientId'      in changes) changes.clientId      = parseInt(changes.clientId);
        if ('transporteurId' in changes) changes.transporteurId = parseInt(changes.transporteurId);
        if (Object.keys(changes).length === 0) {
          showToast(t('common.noChanges'));
          setModalOpen(false);
          return;
        }
        await updateCommande(editingCommande.id, changes);
        showToast(t('commandes.updated'));
      } else {
        await createCommande({
          clientId      : parseInt(formData.clientId),
          transporteurId: parseInt(formData.transporteurId),
          produits      : formData.produits,
          description   : formData.description,
          status        : formData.status,
          paymentMode   : formData.paymentMode,
          ...(formData.date ? { date: formData.date } : {}),
        });
        showToast(t('commandes.created'));
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('commandes.saveFailed'), 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteCommande(deleteConfirm.id);
      setPage(1);
      showToast(t('commandes.deleted'));
      refetch();
    } catch {
      showToast(t('commandes.deleteFailed'), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{t('commandes.title')}</h1>
        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          {t('commandes.newOrder')}
        </button>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      {/* ── Filters ── */}
      <div className="flex flex-col gap-3 mb-5 overflow-hidden">
        {/* Row 1: client + transporteur search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 z-10" width="15" height="15"
                 viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input type="text" placeholder={t('commandes.filterClient')} value={clientFilter}
                   onChange={e => { setClientFilter(e.target.value); setPage(1); }}
                   className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                              text-slate-700 placeholder:text-slate-400 outline-none transition
                              focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          </div>
          <div className="relative flex-1">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 z-10" width="15" height="15"
                 viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input type="text" placeholder={t('commandes.filterTransporteur')} value={transporteurFilter}
                   onChange={e => { setTransporteurFilter(e.target.value); setPage(1); }}
                   className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                              text-slate-700 placeholder:text-slate-400 outline-none transition
                              focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          </div>
        </div>

        {/* Row 2: date range + clear */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 pr-1">
          <input type="date" value={startDate}
                 onChange={e => { setStartDate(e.target.value); setPage(1); }}
                 className="min-w-0 flex-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-600 outline-none transition cursor-pointer
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          <span className="text-slate-300 flex-shrink-0">→</span>
          <input type="date" value={endDate}
                 onChange={e => { setEndDate(e.target.value); setPage(1); }}
                 className="min-w-0 flex-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-600 outline-none transition cursor-pointer
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          {hasFilters && (
            <button onClick={clearFilters}
                    className="flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200
                               text-sm text-slate-500 hover:bg-slate-50 transition-colors">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
              {t('common.clear')}
            </button>
          )}
        </div>
      </div>

      {/* ── Table ── */}
      <Table
        data={commandes}
        loading={loading}
        onDetails={(c) => { setDetails(c); setDetailsOpen(true); }}
        onEdit={openEdit}
        onDelete={(id) => setDeleteConfirm(commandes.find((c: any) => c.id === id))}
        columns={[
          {
            key: 'id', label: '#',
            render: (c: any) => (
              <div>
                <p className="font-semibold text-slate-800 text-sm">{c.id}</p>
              </div>
            ),
          },
          {
            key: 'client.name', label: t('commandes.colClient'),
            render: (c: any) => (
              <div>
                <p className="font-medium text-slate-800 text-sm">{c.client?.name ?? '—'}</p>
                <p className="text-xs text-slate-400">{c.transporteur?.name ?? '—'}</p>
              </div>
            ),
          },
          {
            key: 'status', label: t('commandes.colStatus'), mobileLabel: t('commandes.colStatus'),
            render: (c: any) => <StatusBadge status={c.status} />,
          },
          {
            key: 'totalPrice', label: t('commandes.colTotal'), mobileLabel: t('commandes.colTotal'),
            render: (c: any) => (
              <span className="text-sm font-semibold text-slate-700">
                {Number(c.totalPrice).toFixed(3)}
                <span className="text-xs font-normal text-slate-400 ml-1">DT</span>
              </span>
            ),
          },
          {
            key: 'paymentMode', label: t('commandes.colPayment'), mobileLabel: t('commandes.colPayment'),
            render: (c: any) => {
              const total     = Number(c.totalPrice ?? 0);
              const paid      = Number(c.amountPaid ?? 0);
              const remaining = +(total - paid).toFixed(3);
              if (c.paymentMode === 'credit') {
                if (remaining <= 0) {
                  return <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">{t('commandes.paymentCreditPaid')}</span>;
                }
                return <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">{t('commandes.paymentCreditRemaining', { amount: remaining.toFixed(3) })}</span>;
              }
              return <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">{t('commandes.paymentCash')}</span>;
            },
          },
          {
            key: 'commandeProduits', label: t('commandes.colItems'), mobileLabel: t('commandes.colItems'),
            hiddenOnMobile: true,
            render: (c: any) => (
              <span className="text-xs text-slate-500">
                {t('commandes.products', { count: c.commandeProduits?.length ?? 0 })}
              </span>
            ),
          },
          {
            key: 'date', label: t('common.date'), mobileLabel: t('common.date'),
            hiddenOnMobile: true,
            render: (c: any) => (
              <span className="text-xs text-slate-400">{c.date ?? '—'}</span>
            ),
          },
        ]}
      />

      {/* ── Pagination ── */}
      <Pagination
        page={pagination.page} pages={pagination.pages}
        total={pagination.total} limit={limit}
        onChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
      />

      {/* ── Details Modal ── */}
      <Modal open={detailsOpen} title={t('commandes.detailsTitle')}
             onClose={() => setDetailsOpen(false)} hideFooter>
        {detailsCommande && (
          <div className="space-y-4">
            {/* Meta */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: t('commandes.colClient'), value: detailsCommande.client?.name },
                { label: t('commandes.metaTransporteur'), value: detailsCommande.transporteur?.name },
                { label: t('common.date'),         value: detailsCommande.date },
                { label: t('commandes.colStatus'),       value: <StatusBadge status={detailsCommande.status} /> },
                { label: t('commandes.metaPaymentMode'), value: detailsCommande.paymentMode === 'credit' ? t('commandes.creditLabel') : t('commandes.cashLabel') },
                { label: t('commandes.metaAmountPaid'),         value: detailsCommande.amountPaid ? `${Number(detailsCommande.amountPaid).toFixed(3)} DT` : '—' },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{label}</p>
                  <div className="text-sm font-medium text-slate-800">{value ?? '—'}</div>
                </div>
              ))}
            </div>

            {/* Description */}
            {detailsCommande.description && (
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('common.description')}</p>
                <p className="text-sm text-slate-700">{detailsCommande.description}</p>
              </div>
            )}

            {/* Products */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">{t('commandes.productsTitle')}</p>
              <div className="space-y-2">
                {detailsCommande.commandeProduits?.length > 0
                  ? detailsCommande.commandeProduits.map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between px-3 py-2.5
                                                  rounded-xl border border-slate-100 bg-slate-50">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{item.produit?.productName ?? '—'}</p>
                        <p className="text-xs text-slate-400">
                          {Number(item.produit?.unitPrice ?? 0).toFixed(3)} DT × {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-slate-700">
                        {(Number(item.produit?.unitPrice ?? 0) * item.quantity).toFixed(3)} DT
                      </span>
                    </div>
                  ))
                  : <p className="text-sm text-slate-400 text-center py-4">{t('commandes.noProducts')}</p>
                }
              </div>
            </div>

            {/* Total */}
            <div className="flex items-center justify-between px-4 py-3 rounded-xl border border-indigo-100 bg-indigo-50">
              <span className="text-sm font-semibold text-indigo-700">{t('commandes.total')}</span>
              <span className="text-base font-bold text-indigo-700">
                {Number(detailsCommande.totalPrice).toFixed(3)} DT
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Add / Edit Modal ── */}
      <Modal
        open={modalOpen}
        title={editingCommande ? t('commandes.editTitle') : t('commandes.addTitle')}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
        submitLabel={editingCommande ? t('common.update') : t('commandes.createOrder')}
      >
        {/* Client */}
        <div>
          <label className={labelCls}>{t('commandes.clientLabel')}</label>
          <SearchDropdown
            value={formData.clientId}
            onChange={val => {
              setFormData({ ...formData, clientId: val });
              if (errors.clientId) setErrors({ ...errors, clientId: '' });
            }}
            options={clients.map((c: any) => ({ id: c.id, label: c.name }))}
            placeholder={t('commandes.searchClient')}
          />
          <FieldError text={errors.clientId} />
        </div>

        {/* Transporteur */}
        <div>
          <label className={labelCls}>{t('commandes.transporteurLabel')}</label>
          <SearchDropdown
            value={formData.transporteurId}
            onChange={val => {
              setFormData({ ...formData, transporteurId: val });
              if (errors.transporteurId) setErrors({ ...errors, transporteurId: '' });
            }}
            options={transporteurs.map((u: any) => ({ id: u.id, label: u.name }))}
            placeholder={t('commandes.searchTransporteur')}
          />
          <FieldError text={errors.transporteurId} />
        </div>

        {/* Status + Date */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t('commandes.statusLabel')}</label>
            <select className={selectCls} value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value })}>
              {statusKeys.map(val => (
                <option key={val} value={val}>{t(`common.orderStatus.${val}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t('commandes.dateLabel')}</label>
            <input type="date" className={inputCls} value={formData.date}
                   onChange={e => setFormData({ ...formData, date: e.target.value })} />
          </div>
        </div>

        {/* Payment mode */}
        <div>
          <label className={labelCls}>{t('commandes.paymentLabel')}</label>
          <div className="grid grid-cols-2 gap-2">
            {([
              { v: 'cash',   label: t('commandes.cashLabel'),   sub: t('commandes.cashSub') },
              { v: 'credit', label: t('commandes.creditLabel'), sub: t('commandes.creditSub') },
            ] as const).map(o => {
              const selected = formData.paymentMode === o.v;
              return (
                <button key={o.v} type="button"
                        onClick={() => setFormData({ ...formData, paymentMode: o.v })}
                        className={`text-left px-3.5 py-2.5 rounded-xl border text-sm transition-colors
                          ${selected
                            ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'}`}>
                  <span className="font-semibold">{o.label}</span>
                  <span className="block text-[11px] opacity-80">{o.sub}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Products */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={`${labelCls} mb-0`}>{t('commandes.productsLabel')}</label>
            {formData.produits.length > 0 && (
              <span className="text-xs font-semibold text-indigo-600">
                {t('commandes.totalWithAmount', { amount: totalPrice.toFixed(3) })}
              </span>
            )}
          </div>
          <div className="space-y-2 mb-2">
            {formData.produits.map((item, i) => (
              <ProduitLineItem
                key={i} item={item} index={i}
                produits={produits}
                onChange={updateProduitLine}
                onRemove={removeProduitLine}
              />
            ))}
          </div>
          <button type="button" onClick={() => { addProduitLine(); if (errors.produits) setErrors({ ...errors, produits: '' }); }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-dashed
                             border-indigo-300 text-indigo-600 text-xs font-medium w-full justify-center
                             hover:bg-indigo-50 transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            {t('commandes.addProduct')}
          </button>
          <FieldError text={errors.produits} />
        </div>

        {/* Description */}
        <div>
          <label className={labelCls}>{t('common.description')}</label>
          <textarea className={textareaCls} rows={2} placeholder={t('commandes.descriptionPlaceholder')}
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })} />
        </div>
      </Modal>

      {/* ── Delete confirm ── */}
      <Modal open={!!deleteConfirm} title={t('commandes.deleteTitle')}
             onClose={() => setDeleteConfirm(null)} onSubmit={handleDelete}
             submitLabel={t('common.delete')}>
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444"
                 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
              <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              {t('commandes.deleteForPrefix')}<span className="text-indigo-600">{deleteConfirm?.client?.name}</span>{t('common.deleteSuffix')}
            </p>
            <p className="text-sm text-slate-400 mt-1">{t('common.cannotUndo')}</p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default CommandesPage;