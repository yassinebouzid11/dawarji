import { useState, useEffect } from 'react';
import { getVentes, createVente, updateVente, deleteVente, getProduits } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../contexts/AuthContext';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';

// ── Shared styles ─────────────────────────────────────────────────────────────
const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;

const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';

// ── Avatar initials ───────────────────────────────────────────────────────────
const Avatar = ({ name }: { name: string }) => {
  const initials = name.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();
  const colors = ['bg-indigo-100 text-indigo-600','bg-violet-100 text-violet-600',
                  'bg-pink-100 text-pink-600','bg-amber-100 text-amber-600',
                  'bg-emerald-100 text-emerald-600'];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${color}`}>
      {initials}
    </div>
  );
};

// ── Currency format ───────────────────────────────────────────────────────────
const fmt = (n: number) =>
  n.toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' TND';

// ── Product row in form ───────────────────────────────────────────────────────
interface ProduitLine { produitId: number; quantity: number; name: string; unitPrice: number; }

const ProduitSelector = ({
  lines, produits, onChange,
}: {
  lines    : ProduitLine[];
  produits : any[];
  onChange : (lines: ProduitLine[]) => void;
}) => {
  const addLine = () => {
    const first = produits[0];
    if (!first) return;
    onChange([...lines, { produitId: first.id, quantity: 1, name: first.productName, unitPrice: first.unitPrice }]);
  };

  const removeLine = (i: number) => onChange(lines.filter((_, idx) => idx !== i));

  const updateLine = (i: number, field: 'produitId' | 'quantity', value: number) => {
    const updated = lines.map((l, idx) => {
      if (idx !== i) return l;
      if (field === 'produitId') {
        const p = produits.find(p => p.id === value);
        return { ...l, produitId: value, name: p?.productName ?? '', unitPrice: p?.unitPrice ?? 0 };
      }
      return { ...l, quantity: value };
    });
    onChange(updated);
  };

  const total = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className={labelCls.replace('mb-1.5', '')}>Products *</label>
        <button type="button" onClick={addLine}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add product
        </button>
      </div>
      <div className="space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="flex items-center gap-2 bg-slate-50 rounded-xl p-2.5">
            {/* Product select */}
            <select
              value={l.produitId}
              onChange={e => updateLine(i, 'produitId', parseInt(e.target.value))}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700
                         outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 min-w-0"
            >
              {produits.map(p => (
                <option key={p.id} value={p.id}>{p.productName} — {fmt(p.unitPrice)}</option>
              ))}
            </select>
            {/* Quantity */}
            <input
              type="number" min={1} value={l.quantity}
              onChange={e => updateLine(i, 'quantity', Math.max(1, parseInt(e.target.value) || 1))}
              className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700
                         outline-none text-center focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
            {/* Line total */}
            <span className="text-xs font-semibold text-slate-700 w-24 text-right flex-shrink-0">
              {fmt(l.unitPrice * l.quantity)}
            </span>
            {/* Remove */}
            <button type="button" onClick={() => removeLine(i)}
                    className="text-slate-300 hover:text-red-400 transition-colors flex-shrink-0">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        ))}

        {lines.length === 0 && (
          <div className="text-center py-4 rounded-xl border-2 border-dashed border-slate-200">
            <p className="text-xs text-slate-400">No products added yet</p>
          </div>
        )}

        {lines.length > 0 && (
          <div className="flex justify-between items-center pt-1 px-1">
            <span className="text-xs text-slate-400">{lines.length} product{lines.length !== 1 ? 's' : ''}</span>
            <span className="text-sm font-bold text-slate-800">Total: {fmt(total)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────────
const VentesPage = () => {
  const { user } = useAuth();

  const [page, setPage]     = useState(1);
  const [limit, setLimit]   = useState(10);
  const [searchClient, setSearchClient]           = useState('');
  const [searchUser, setSearchUser] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate]     = useState('');

  const [modalOpen, setModalOpen]     = useState(false);
  const [editingVente, setEditing]    = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const emptyForm = { clientName: '', clientAddress: '', description: '', date: '' };
  const [formData, setFormData] = useState(emptyForm);
  const [produitLines, setProduitLines] = useState<ProduitLine[]>([]);

  const { data, loading, error, refetch } = useFetch(
    () => getVentes(page, limit, searchClient || undefined, searchUser || undefined, startDate || undefined, endDate || undefined),
    [page, limit, searchClient, searchUser, startDate, endDate]
  );

  // Fetch all products for the selector
  const { data: produitsData } = useFetch(() => getProduits(1, 100), []);
  const allProduits = produitsData?.produits ?? [];

  const ventes     = data?.ventes     ?? [];
  const pagination = data?.pagination ?? { page: 1, pages: 1, total: 0 };

  const hasFilters = searchClient || searchUser || startDate || endDate;

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const openAdd = () => {
    setEditing(null);
    setFormData(emptyForm);
    setProduitLines(allProduits.length ? [{
      produitId: allProduits[0].id,
      quantity : 1,
      name     : allProduits[0].productName,
      unitPrice: allProduits[0].unitPrice,
    }] : []);
    setModalOpen(true);
  };

  const openEdit = (vente: any) => {
    setEditing(vente);
    setFormData({
      clientName   : vente.clientName ?? '',
      clientAddress: vente.clientAddress ?? '',
      description  : vente.description ?? '',
      date         : vente.date ?? '',
    });
    setProduitLines(
      (vente.venteProduits ?? []).map((vp: any) => ({
        produitId: vp.produitId,
        quantity : vp.quantity,
        name     : vp.produit?.productName ?? '',
        unitPrice: vp.unitPrice,
      }))
    );
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.clientName.trim()) return showToast('Client name is required', 'error');
    if (!produitLines.length) return showToast('Add at least one product', 'error');

    setFormLoading(true);
    try {
      const payload = {
        ...formData,
        produits: produitLines.map(l => ({ produitId: l.produitId, quantity: l.quantity })),
      };
      if (editingVente) {
        await updateVente(editingVente.id, payload);
        showToast('Vente updated successfully');
      } else {
        await createVente(payload);
        showToast('Vente created successfully');
      }
      refetch();
      setModalOpen(false);
    } catch {
      showToast('Failed to save vente', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteVente(deleteConfirm.id);
      showToast('Vente deleted');
      setPage(1);
      refetch();
    } catch {
      showToast('Failed to delete vente', 'error');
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
          <h1 className="text-xl font-bold text-slate-800">Ventes</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {pagination.total ?? 0} vente{(pagination.total ?? 0) !== 1 ? 's' : ''} total
          </p>
        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          New Vente
        </button>
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-wrap gap-3 mb-5">
        {/* Client search */}
        <div className="relative">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="14" height="14"
               viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input type="text" placeholder="Search client…" value={searchClient}
                 onChange={e => { setSearchClient(e.target.value); setPage(1); }}
                 className="pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-700 placeholder:text-slate-400 outline-none transition
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 w-44" />
        </div>

        {/* User search — hidden for TRANSPORTEUR role */}
        {isManager && (
          <div className="relative">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="14" height="14"
                 viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input type="text" placeholder="Search user…" value={searchUser}
                   onChange={e => { setSearchUser(e.target.value); setPage(1); }}
                   className="pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                              text-slate-700 placeholder:text-slate-400 outline-none transition
                              focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 w-48" />
          </div>
        )}

        {/* Date range */}
        <input type="date" value={startDate}
               onChange={e => { setStartDate(e.target.value); setPage(1); }}
               className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700
                          outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        <input type="date" value={endDate}
               onChange={e => { setEndDate(e.target.value); setPage(1); }}
               className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700
                          outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />

        {hasFilters && (
          <button onClick={() => { setSearchClient(''); setSearchUser(''); setStartDate(''); setEndDate(''); setPage(1); }}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200
                             text-sm text-slate-500 hover:bg-slate-50 transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
            Clear
          </button>
        )}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      {/* ── Table ── */}
      <Table
        data={ventes}
        loading={loading}
        onEdit={openEdit}
        onDelete={(id) => setDeleteConfirm(ventes.find((v: any) => v.id === id))}
        columns={[
          {
            key: 'clientName', label: 'Client',
            render: (v: any) => (
              <div className="flex items-center gap-3">
                <Avatar name={v.clientName} />
                <div>
                  <p className="font-medium text-slate-800 text-sm">{v.clientName}</p>
                  {v.clientAddress && <p className="text-xs text-slate-400">{v.clientAddress}</p>}
                </div>
              </div>
            ),
          },
          {
            key: 'user', label: 'User',
            render: (v: any) => (
              <span className="text-sm text-slate-600">{v.user?.name ?? '—'}</span>
            ),
          },
          {
            key: 'venteProduits', label: 'Products',
            render: (v: any) => (
              <div className="flex flex-wrap gap-1">
                {(v.venteProduits ?? []).slice(0, 3).map((vp: any, i: number) => (
                  <span key={i} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 whitespace-nowrap">
                    {vp.produit?.productName ?? '—'} ×{vp.quantity}
                  </span>
                ))}
                {(v.venteProduits ?? []).length > 3 && (
                  <span className="text-[10px] text-slate-400">+{v.venteProduits.length - 3} more</span>
                )}
              </div>
            ),
          },
          {
            key: 'totalPrice', label: 'Total',
            render: (v: any) => (
              <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">{fmt(v.totalPrice ?? 0)}</span>
            ),
          },
          {
            key: 'date', label: 'Date',
            render: (v: any) => (
              <span className="text-xs text-slate-400 whitespace-nowrap">{v.date ?? '—'}</span>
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

      {/* ── Add / Edit Modal ── */}
      <Modal open={modalOpen} title={editingVente ? 'Edit Vente' : 'New Vente'}
             onClose={() => setModalOpen(false)} onSubmit={handleSubmit}
             loading={formLoading} submitLabel={editingVente ? 'Update' : 'Create Vente'}>
        <div>
          <label className={labelCls}>Client Name *</label>
          <input type="text" className={inputCls} placeholder="Client name" required {...field('clientName')} />
        </div>
        <div>
          <label className={labelCls}>Client Address</label>
          <input type="text" className={inputCls} placeholder="City, Region" {...field('clientAddress')} />
        </div>
        <div>
          <label className={labelCls}>Date</label>
          <input type="date" className={inputCls} {...field('date')} />
        </div>
        <div>
          <label className={labelCls}>Description</label>
          <input type="text" className={inputCls} placeholder="Optional note" {...field('description')} />
        </div>
        <ProduitSelector
          lines={produitLines}
          produits={allProduits}
          onChange={setProduitLines}
        />
      </Modal>

      {/* ── Delete confirm Modal ── */}
      <Modal open={!!deleteConfirm} title="Delete Vente"
             onClose={() => setDeleteConfirm(null)} onSubmit={handleDelete}
             submitLabel="Delete">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
              <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              Delete vente for <span className="text-indigo-600">{deleteConfirm?.clientName}</span>?
            </p>
            <p className="text-sm text-slate-400 mt-1">This action cannot be undone.</p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default VentesPage;
