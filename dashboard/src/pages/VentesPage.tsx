import { useState, useRef, useEffect } from 'react';
import { getVentes, createVente, updateVente, deleteVente, getProduits, getClients } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../contexts/AuthContext';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';
import { diff } from '../utils/diff';
import { errorFieldCls } from '../utils/validation';
import FieldError from '../components/FieldError';
import { useTranslation } from '../i18n/LanguageProvider';

// ── Styles ────────────────────────────────────────────────────────────────────
const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const textareaCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition resize-none
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';

// ── Searchable dropdown ───────────────────────────────────────────────────────
interface SearchDropdownProps {
  value: string;
  onChange: (val: string) => void;
  options: { id: number; label: string }[];
  placeholder: string;
}

const SearchDropdown = ({ value, onChange, options, placeholder }: SearchDropdownProps) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [open, setOpen]   = useState(false);
  const ref               = useRef<HTMLDivElement>(null);
  const selected          = options.find(o => String(o.id) === value);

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
            ? <p className="px-4 py-3 text-sm text-slate-400">{t('ventes.noResults')}</p>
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

// ── Client picker (debounced server-side search) ──────────────────────────────
interface ClientHit {
  id: number;
  name: string;
  phone?: string | null;
  address?: string | null;
}

interface ClientPickerProps {
  name: string;
  selectedId: number | null;
  onChangeName: (name: string) => void;
  onPick: (c: ClientHit) => void;
}

const ClientPicker = ({ name, selectedId, onChangeName, onPick }: ClientPickerProps) => {
  const { t } = useTranslation();
  const [matches, setMatches] = useState<ClientHit[]>([]);
  const [open, setOpen]       = useState(false);
  const [loading, setLoading] = useState(false);
  const ref                   = useRef<HTMLDivElement>(null);
  // Suppress the search effect for the tick where we just programmatically
  // wrote the name after a pick — otherwise it would instantly re-search.
  const justPickedRef         = useRef(false);

  // Click-outside closes the dropdown without clearing the selection.
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (justPickedRef.current) {
      justPickedRef.current = false;
      return;
    }
    const q = name.trim();
    if (q.length < 2) {
      setMatches([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await getClients(1, 10, q);
        const list: ClientHit[] = r.data.clients ?? [];
        setMatches(list);
        setOpen(list.length > 0);
      } catch {
        setMatches([]);
        setOpen(false);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [name]);

  const handlePick = (c: ClientHit) => {
    justPickedRef.current = true;
    onPick(c);
    setOpen(false);
    setMatches([]);
  };

  return (
    <div className="relative" ref={ref}>
      <div className="relative">
        <input
          type="text"
          className={inputCls}
          value={name}
          onChange={e => onChangeName(e.target.value)}
          onFocus={() => { if (matches.length > 0) setOpen(true); }}
          placeholder={t('ventes.clientSearchPlaceholder')}
          required
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none">
          {selectedId != null ? (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[10px] font-semibold text-emerald-700">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              {t('ventes.existing')}
            </span>
          ) : loading ? (
            <span className="w-3 h-3 rounded-full border-2 border-slate-200 border-t-indigo-500 animate-spin" />
          ) : null}
        </div>
      </div>

      {open && matches.length > 0 && (
        <div className="absolute top-full left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto
                        rounded-xl border border-slate-200 bg-white shadow-lg">
          {matches.map(c => (
            <button key={c.id} type="button"
                    onClick={() => handlePick(c)}
                    className="w-full text-left px-4 py-2.5 text-sm transition-colors
                               hover:bg-indigo-50 border-b border-slate-50 last:border-b-0">
              <p className="font-medium text-slate-800">{c.name}</p>
              {(c.phone || c.address) && (
                <p className="text-xs text-slate-400 truncate">
                  {[c.phone, c.address].filter(Boolean).join(' · ')}
                </p>
              )}
            </button>
          ))}
          <p className="px-4 py-2 text-[11px] text-slate-400 bg-slate-50">
            {t('ventes.reuseHint')}
          </p>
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
          placeholder={t('ventes.searchProduct')}
        />
      </div>
      <div className="w-20 flex-shrink-0">
        <input
          type="number" min={1}
          value={item.quantity}
          onChange={e => onChange(index, { ...item, quantity: parseInt(e.target.value) || 1 })}
          className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                     text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 text-center"
          placeholder={t('ventes.qty')}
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
const VentesPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  const [page, setPage]         = useState(1);
  const [limit, setLimit]       = useState(10);
  const [searchClient, setSearchClient] = useState('');
  const [searchUser, setSearchUser]     = useState('');
  const [startDate, setStartDate]       = useState('');
  const [endDate, setEndDate]           = useState('');

  const [modalOpen, setModalOpen]         = useState(false);
  const [detailsOpen, setDetailsOpen]     = useState(false);
  const [editingVente, setEditing]        = useState<any>(null);
  const [detailsVente, setDetailsVente]   = useState<any>(null);
  const [formLoading, setFormLoading]     = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const emptyForm = { clientName: '', clientAddress: '', description: '' };
  const [formData, setFormData]       = useState(emptyForm);
  const [errors, setErrors]           = useState<Record<string, string>>({});
  const originalFormData              = useRef(emptyForm);
  const [produitLines, setProduitLines] = useState<ProduitLine[]>([]);
  const originalProduitLines          = useRef<ProduitLine[]>([]);
  // Set only when the user picks an existing client from the search. Typing
  // afterwards clears it so the backend treats the new value as a fresh upsert.
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);

  const { data, loading, error, refetch } = useFetch(
    () => getVentes(page, limit, searchClient || undefined, searchUser || undefined, startDate || undefined, endDate || undefined),
    [page, limit, searchClient, searchUser, startDate, endDate]
  );

  const { data: produitsData } = useFetch(() => getProduits(1, 10000), []);
  const allProduits = produitsData?.produits ?? [];

  const ventes     = data?.ventes     ?? [];
  const pagination = data?.pagination ?? { page: 1, pages: 1, total: 0 };
  const hasFilters = searchClient || searchUser || startDate || endDate;

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const totalPrice = produitLines.reduce((sum, item) => {
    const p = allProduits.find((p: any) => p.id === item.produitId);
    return sum + (p ? Number(p.unitPrice) * item.quantity : 0);
  }, 0);

  const updateProduitLine = (i: number, val: ProduitLine) => {
    const next = [...produitLines];
    next[i] = val;
    setProduitLines(next);
  };

  const removeProduitLine = (i: number) =>
    setProduitLines(produitLines.filter((_, idx) => idx !== i));

  const addProduitLine = () =>
    setProduitLines([...produitLines, { produitId: 0, quantity: 1 }]);

  const openAdd = () => {
    setEditing(null);
    setFormData(emptyForm);
    originalFormData.current = emptyForm;
    setProduitLines([]);
    originalProduitLines.current = [];
    setSelectedClientId(null);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (vente: any) => {
    setEditing(vente);
    setErrors({});
    const data = {
      clientName   : vente.clientName ?? '',
      clientAddress: vente.clientAddress ?? '',
      description  : vente.description ?? '',
    };
    setFormData(data);
    originalFormData.current = data;
    const lines = (vente.venteProduits ?? []).map((vp: any) => ({
      produitId: vp.produitId,
      quantity : vp.quantity,
    }));
    setProduitLines(lines);
    originalProduitLines.current = lines;
    setSelectedClientId(null);
    setModalOpen(true);
  };

  // Mirrors venteSchema: clientName required, produits >=1 with each line
  // having a produit picked and quantity >= 1.
  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.clientName.trim()) e.clientName = t('ventes.clientNameRequired');
    if (!produitLines.length) {
      e.produits = t('ventes.addOneProduct');
    } else if (produitLines.some(p => !p.produitId)) {
      e.produits = t('ventes.allLinesProduct');
    } else if (produitLines.some(p => !p.quantity || p.quantity < 1)) {
      e.produits = t('validation.quantityMin1');
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setFormLoading(true);
    try {
      const currentProduits = produitLines.map(l => ({ produitId: l.produitId, quantity: l.quantity }));

      if (editingVente) {
        const changes: any = diff(originalFormData.current, formData);
        // Only include `produits` if the line items actually changed.
        if (JSON.stringify(currentProduits) !== JSON.stringify(originalProduitLines.current)) {
          changes.produits = currentProduits;
        }
        if (Object.keys(changes).length === 0) {
          showToast(t('common.noChanges'));
          setModalOpen(false);
          return;
        }
        await updateVente(editingVente.id, changes);
        showToast(t('ventes.updated'));
      } else {
        await createVente({
          ...(selectedClientId != null ? { clientId: selectedClientId } : {}),
          ...formData,
          produits: currentProduits,
        });
        showToast(t('ventes.created'));
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('ventes.saveFailed'), 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteVente(deleteConfirm.id);
      showToast(t('ventes.deleted'));
      setPage(1);
      refetch();
    } catch {
      showToast(t('ventes.deleteFailed'), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  const field = (key: keyof typeof emptyForm) => ({
    value   : formData[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, [key]: e.target.value }),
  });

  const isManager = user?.role === 'COMPANY_MANAGER' || user?.role === 'SUPER_ADMIN' || user?.role === 'REPARTITEUR';

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{t('ventes.title')}</h1>

        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          {t('ventes.newVente')}
        </button>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      {/* ── Filters ── */}
      <div className="flex flex-col gap-3 mb-5 overflow-hidden">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 z-10" width="15" height="15"
                 viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input type="text" placeholder={t('ventes.filterClient')} value={searchClient}
                   onChange={e => { setSearchClient(e.target.value); setPage(1); }}
                   className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                              text-slate-700 placeholder:text-slate-400 outline-none transition
                              focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          </div>
          {isManager && (
            <div className="relative flex-1">
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 z-10" width="15" height="15"
                   viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
              </svg>
              <input type="text" placeholder={t('ventes.filterUser')} value={searchUser}
                     onChange={e => { setSearchUser(e.target.value); setPage(1); }}
                     className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                                text-slate-700 placeholder:text-slate-400 outline-none transition
                                focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
            </div>
          )}
        </div>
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
            <button onClick={() => { setSearchClient(''); setSearchUser(''); setStartDate(''); setEndDate(''); setPage(1); }}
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
        data={ventes}
        loading={loading}
        onDetails={(v) => { setDetailsVente(v); setDetailsOpen(true); }}
        onEdit={openEdit}
        onDelete={(id) => setDeleteConfirm(ventes.find((v: any) => v.id === id))}
        columns={[
          {
            key: 'clientName', label: t('ventes.colClient'),
            render: (v: any) => (
              <div>
                <p className="font-medium text-slate-800 text-sm">{v.clientName}</p>
                <p className="text-xs text-slate-400">{v.user?.name ?? '—'}</p>
              </div>
            ),
          },
          {
            key: 'totalPrice', label: t('ventes.colTotal'), mobileLabel: t('ventes.colTotal'),
            render: (v: any) => (
              <span className="text-sm font-semibold text-slate-700">
                {Number(v.totalPrice ?? 0).toFixed(3)}
                <span className="text-xs font-normal text-slate-400 ml-1">DT</span>
              </span>
            ),
          },
          {
            key: 'venteProduits', label: t('ventes.colItems'), mobileLabel: t('ventes.colItems'),
            hiddenOnMobile: true,
            render: (v: any) => (
              <span className="text-xs text-slate-500">
                {t('ventes.products', { count: v.venteProduits?.length ?? 0 })}
              </span>
            ),
          },
          {
            key: 'date', label: t('common.date'), mobileLabel: t('common.date'),
            hiddenOnMobile: true,
            render: (v: any) => (
              <span className="text-xs text-slate-400">{v.date ?? '—'}</span>
            ),
          },
        ]}
      />

      {/* ── Pagination ── */}
      <Pagination
        page={pagination.page} pages={pagination.pages}
        total={pagination.total} limit={limit}
        onChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }}
      />

      {/* ── Details Modal ── */}
      <Modal open={detailsOpen} title={t('ventes.detailsTitle')}
             onClose={() => setDetailsOpen(false)} hideFooter>
        {detailsVente && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: t('ventes.colClient'),  value: detailsVente.clientName },
                { label: t('ventes.metaUser'),    value: detailsVente.user?.name },
                { label: t('common.date'),    value: detailsVente.date },
                { label: t('common.address'), value: detailsVente.clientAddress },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{label}</p>
                  <div className="text-sm font-medium text-slate-800">{value ?? '—'}</div>
                </div>
              ))}
            </div>
            {detailsVente.description && (
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('common.description')}</p>
                <p className="text-sm text-slate-700">{detailsVente.description}</p>
              </div>
            )}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">{t('ventes.productsTitle')}</p>
              <div className="space-y-2">
                {detailsVente.venteProduits?.length > 0
                  ? detailsVente.venteProduits.map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between px-3 py-2.5
                                                  rounded-xl border border-slate-100 bg-slate-50">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{item.produit?.productName ?? '—'}</p>
                        <p className="text-xs text-slate-400">
                          {Number(item.unitPrice ?? 0).toFixed(3)} DT × {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-slate-700">
                        {(Number(item.unitPrice ?? 0) * item.quantity).toFixed(3)} DT
                      </span>
                    </div>
                  ))
                  : <p className="text-sm text-slate-400 text-center py-4">{t('ventes.noProducts')}</p>
                }
              </div>
            </div>
            <div className="flex items-center justify-between px-4 py-3 rounded-xl border border-indigo-100 bg-indigo-50">
              <span className="text-sm font-semibold text-indigo-700">{t('ventes.total')}</span>
              <span className="text-base font-bold text-indigo-700">
                {Number(detailsVente.totalPrice ?? 0).toFixed(3)} DT
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Add / Edit Modal ── */}
      <Modal open={modalOpen} title={editingVente ? t('ventes.editTitle') : t('ventes.addTitle')}
             onClose={() => setModalOpen(false)} onSubmit={handleSubmit}
             loading={formLoading} submitLabel={editingVente ? t('common.update') : t('ventes.createVente')}>
        <div>
          <label className={labelCls}>{t('ventes.clientNameLabel')}</label>
          {editingVente ? (
            <input type="text" className={`${inputCls} ${errors.clientName ? errorFieldCls : ''}`} placeholder={t('ventes.clientNamePlaceholder')} {...field('clientName')} />
          ) : (
            <ClientPicker
              name={formData.clientName}
              selectedId={selectedClientId}
              onChangeName={(v) => {
                // Typing after a pick unbinds the saved id; the new value is
                // treated as a fresh search / new-client name on submit.
                if (selectedClientId != null) setSelectedClientId(null);
                setFormData({ ...formData, clientName: v });
                if (errors.clientName) setErrors({ ...errors, clientName: '' });
              }}
              onPick={(c) => {
                setSelectedClientId(c.id);
                setFormData({
                  ...formData,
                  clientName   : c.name,
                  clientAddress: c.address ?? '',
                });
                if (errors.clientName) setErrors({ ...errors, clientName: '' });
              }}
            />
          )}
          <FieldError text={errors.clientName} />
        </div>
        <div>
          <label className={labelCls}>{t('ventes.clientAddressLabel')}</label>
          <input type="text" className={inputCls} placeholder={t('ventes.clientAddressPlaceholder')} {...field('clientAddress')} />
        </div>

        {/* Products */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={`${labelCls} mb-0`}>{t('ventes.productsLabel')}</label>
            {produitLines.length > 0 && (
              <span className="text-xs font-semibold text-indigo-600">
                {t('ventes.totalWithAmount', { amount: totalPrice.toFixed(3) })}
              </span>
            )}
          </div>
          <div className="space-y-2 mb-2">
            {produitLines.map((item, i) => (
              <ProduitLineItem
                key={i} item={item} index={i}
                produits={allProduits}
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
            {t('ventes.addProduct')}
          </button>
          <FieldError text={errors.produits} />
        </div>

        <div>
          <label className={labelCls}>{t('common.description')}</label>
          <textarea className={textareaCls} rows={2} placeholder={t('ventes.descriptionPlaceholder')}
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })} />
        </div>
      </Modal>

      {/* ── Delete confirm Modal ── */}
      <Modal open={!!deleteConfirm} title={t('ventes.deleteTitle')}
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
              {t('ventes.deleteForPrefix')}<span className="text-indigo-600">{deleteConfirm?.clientName}</span>{t('common.deleteSuffix')}
            </p>
            <p className="text-sm text-slate-400 mt-1">{t('common.cannotUndo')}</p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default VentesPage;
