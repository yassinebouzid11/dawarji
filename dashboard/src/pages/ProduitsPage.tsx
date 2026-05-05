import { useState } from 'react';
import { getProduits, createProduit, updateProduit, deleteProduit } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';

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

// ── Stock badge ───────────────────────────────────────────────────────────────
const StockBadge = ({ qty }: { qty: number }) => {
  if (qty === 0)   return <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-600">Out of stock</span>;
  if (qty <= 10)   return <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-600">Low · {qty}</span>;
  return               <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-600">In stock · {qty}</span>;
};

// ── Product icon avatar ───────────────────────────────────────────────────────
const ProductAvatar = ({ name }: { name: string }) => {
  const initials = name.slice(0, 2).toUpperCase();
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

// ── Page ──────────────────────────────────────────────────────────────────────
const ProduitsPage = () => {
  const [page, setPage]               = useState(1);
  const [limit, setLimit]             = useState(5);
  const [search, setSearch]           = useState('');
  const [modalOpen, setModalOpen]     = useState(false);
  const [editingProduit, setEditing]  = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [formData, setFormData] = useState({
    productName: '', quantity: '', unitPrice: '', description: '',
  });

  const { data, loading, error, refetch } = useFetch(
    () => getProduits(page, limit, search || undefined),
    [page, limit, search]
  );

  const produits   = data?.produits    || [];
  const pagination = data?.pagination  || { page: 1, pages: 1, total: 0 };

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const openAdd = () => {
    setEditing(null);
    setFormData({ productName: '', quantity: '', unitPrice: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setFormData({
      productName: p.productName || '',
      quantity   : String(p.quantity ?? ''),
      unitPrice  : String(p.unitPrice ?? ''),
      description: p.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    setFormLoading(true);
    try {
      const payload = {
        ...formData,
        quantity : parseInt(formData.quantity, 10)   || 0,
        unitPrice: parseFloat(formData.unitPrice)    || 0,
      };
      if (editingProduit) {
        await updateProduit(editingProduit.id, payload);
        showToast('Product updated successfully');
      } else {
        await createProduit(payload);
        showToast('Product added successfully');
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to save product', 'error');
    } finally {
      setFormLoading(false);
    }
  };
console.log(produits);
  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteProduit(deleteConfirm.id);
      setPage(1);
      showToast('Product deleted');
      refetch();
    } catch {
      showToast('Failed to delete product', 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  const field = (key: keyof typeof formData) => ({
    value: formData[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFormData({ ...formData, [key]: e.target.value }),
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Stock</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {pagination.total} product{pagination.total !== 1 ? 's' : ''} total
          </p>
        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add Product
        </button>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* ── Search ── */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="15" height="15"
               viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
               strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input type="text" placeholder="Search products…" value={search}
                 onChange={e => { setSearch(e.target.value); setPage(1); }}
                 className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-700 placeholder:text-slate-400 outline-none transition
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        </div>
        {search && (
          <button onClick={() => { setSearch(''); setPage(1); }}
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

      {/* ── Table ── */}
      <Table
        data={produits}
        loading={loading}
        onEdit={openEdit}
        onDelete={(id) => setDeleteConfirm(produits.find((p: any) => p.id === id))}
        columns={[
          {
            key: 'productName', label: 'Product',
            render: (p: any) => (
              <div className="flex items-center gap-3">
                <ProductAvatar name={p.productName} />
                <div>
                  <p className="font-medium text-slate-800 text-sm">{p.productName}</p>
                  {p.description && (
                    <p className="text-xs text-slate-400 truncate max-w-[180px]">{p.description}</p>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: 'quantity', label: 'Stock', mobileLabel: 'Stock',
            render: (p: any) => <StockBadge qty={p.quantity} />,
          },
          {
            key: 'unitPrice', label: 'Unit Price', mobileLabel: 'Price',
            render: (p: any) => (
              <span className="text-sm font-semibold text-slate-700">
                {Number(p.unitPrice).toFixed(3)}
                <span className="text-xs font-normal text-slate-400 ml-1">DT</span>
              </span>
            ),
          },
          {
            key: 'createdAt', label: 'Added', mobileLabel: 'Added',
            hiddenOnMobile: true,
            render: (p: any) => (
              <span className="text-xs text-slate-400">
                {p.createdAt ? p.createdAt : '—'}
              </span>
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

      {/* ── Add / Edit Modal ── */}
      <Modal
        open={modalOpen}
        title={editingProduit ? 'Edit Product' : 'Add Product'}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
        submitLabel={editingProduit ? 'Update' : 'Add Product'}
      >
        <div>
          <label className={labelCls}>Product Name *</label>
          <input type="text" className={inputCls} placeholder="e.g. Huile moteur 5L" required {...field('productName')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Quantity *</label>
            <input type="number" className={inputCls} placeholder="0" min="0" required {...field('quantity')} />
          </div>
          <div>
            <label className={labelCls}>Unit Price (DT) *</label>
            <input type="number" className={inputCls} placeholder="0.000" min="0" step="0.001" required {...field('unitPrice')} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Description</label>
          <textarea className={textareaCls} placeholder="Optional description…" rows={3} {...field('description')} />
        </div>
      </Modal>

      {/* ── Delete confirm ── */}
      <Modal open={!!deleteConfirm} title="Delete Product"
             onClose={() => setDeleteConfirm(null)} onSubmit={handleDelete}
             submitLabel="Delete">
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
              Delete <span className="text-indigo-600">{deleteConfirm?.productName}</span>?
            </p>
            <p className="text-sm text-slate-400 mt-1">This action cannot be undone.</p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default ProduitsPage;