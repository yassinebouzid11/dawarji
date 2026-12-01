import { useRef, useState } from 'react';
import { getProduits, createProduit, updateProduit, restockProduit, deleteProduit } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';
import { diff } from '../utils/diff';
import { useTranslation } from '../i18n/LanguageProvider';
import { errorFieldCls, parseNum } from '../utils/validation';
import FieldError from '../components/FieldError';


const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const textareaCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition resize-none
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';


const STOCK_CRITICAL = 5;
const STOCK_LOW      = 40;

const StockBadge = ({ qty }: { qty: number }) => {
  const { t } = useTranslation();
  if (qty === 0)              return <span className="inline-block text-[11px] font-semibold px-2 py-1 rounded-full bg-red-100    text-red-600">{t('produits.stockOut')}</span>;
  if (qty <= STOCK_CRITICAL)  return <span className="inline-block text-[11px] font-semibold px-2 py-1 rounded-full bg-red-100    text-red-600">{t('produits.stockCritical', { qty })}</span>;
  if (qty <= STOCK_LOW)       return <span className="inline-block text-[11px] font-semibold px-2 py-1 rounded-full bg-amber-100  text-amber-600">{t('produits.stockLow', { qty })}</span>;
  return                             <span className="inline-block text-[11px] font-semibold px-2 py-1 rounded-full bg-emerald-100 text-emerald-600">{t('produits.stockAvailable', { qty })}</span>;
};



const ProduitsPage = () => {
  const { t } = useTranslation();
  const [page, setPage]               = useState(1);
  const [limit, setLimit]             = useState(10);
  const [search, setSearch]           = useState('');
  const [modalOpen, setModalOpen]     = useState(false);
  const [editingProduit, setEditing]  = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [restockTarget, setRestockTarget] = useState<any>(null);
  const [restockDelta,  setRestockDelta]  = useState<string>('');
  const [restockLoading, setRestockLoading] = useState(false);
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const emptyForm = { productName: '', quantity: '', unitPrice: '', description: '', taxes: [] as { name: string; rate: string }[] };
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const [restockError, setRestockError] = useState('');
  const originalFormData = useRef(emptyForm);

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
    setFormData(emptyForm);
    originalFormData.current = emptyForm;
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    const data = {
      productName: p.productName || '',
      quantity   : String(p.quantity ?? ''),
      unitPrice  : String(p.unitPrice ?? ''),
      description: p.description || '',
      taxes      : (p.taxes || []).map((tax: any) => ({ name: tax.name, rate: String(tax.rate) })),
    };
    setFormData(data);
    originalFormData.current = data;
    setErrors({});
    setModalOpen(true);
  };

  const openRestock = (p: any) => {
    setRestockTarget(p);
    setRestockDelta('');
    setRestockError('');
  };


  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.productName.trim()) e.productName = t('validation.required');
    const price = parseNum(formData.unitPrice);
    if (price == null)     e.unitPrice = t('validation.required');
    else if (price < 0)    e.unitPrice = t('validation.min0');
    formData.taxes.forEach((tax, index) => {
      if (!tax.name.trim()) e[`tax-${index}-name`] = t('validation.required');
      const rate = parseNum(tax.rate);
      if (rate == null) e[`tax-${index}-rate`] = t('validation.required');
      else if (rate < 0) e[`tax-${index}-rate`] = t('validation.min0');
    });
    if (!editingProduit) {
      const q = parseNum(formData.quantity);
      if (q == null || !Number.isInteger(q)) e.quantity = t('validation.integer');
      else if (q < 0)                        e.quantity = t('validation.min0');
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRestock = async () => {
    if (!restockTarget) return;
    const n = parseInt(restockDelta, 10);
    if (!Number.isInteger(n) || n <= 0) {
      setRestockError(t('validation.minPositive'));
      return;
    }
    setRestockError('');
    setRestockLoading(true);
    try {
      await restockProduit(restockTarget.id, n);
      showToast(t('produits.addedUnits', { count: n, name: restockTarget.productName }));
      setRestockTarget(null);
      refetch();
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('produits.restockFailed'), 'error');
    } finally {
      setRestockLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setFormLoading(true);
    try {
      if (editingProduit) {
        const changes: any = diff(originalFormData.current, formData);
        if ('quantity'  in changes) changes.quantity  = parseInt(formData.quantity, 10) || 0;
        if ('unitPrice' in changes) changes.unitPrice = parseFloat(formData.unitPrice)  || 0;
        if ('taxes' in changes) changes.taxes = formData.taxes.map(tax => ({ name: tax.name.trim(), rate: parseFloat(tax.rate) || 0 }));
        if (Object.keys(changes).length === 0) {
          showToast(t('common.noChanges'));
          setModalOpen(false);
          return;
        }
        await updateProduit(editingProduit.id, changes);
        showToast(t('produits.updated'));
      } else {
        await createProduit({
          ...formData,
          quantity : parseInt(formData.quantity, 10) || 0,
          unitPrice: parseFloat(formData.unitPrice)  || 0,
          taxes: formData.taxes.map(tax => ({ name: tax.name.trim(), rate: parseFloat(tax.rate) || 0 })),
        });
        showToast(t('produits.addedMsg'));
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('produits.saveFailed'), 'error');
    } finally {
      setFormLoading(false);
    }
  };
  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteProduit(deleteConfirm.id);
      setPage(1);
      showToast(t('produits.deleted'));
      refetch();
    } catch {
      showToast(t('produits.deleteFailed'), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  const field = (key: Exclude<keyof typeof formData, 'taxes'>) => ({
    value: formData[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setFormData({ ...formData, [key]: e.target.value });
      if (errors[key]) setErrors({ ...errors, [key]: '' });
    },
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{t('produits.title')}</h1>
        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          {t('produits.add')}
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
          <input type="text" placeholder={t('produits.searchPlaceholder')} value={search}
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
            {t('common.clear')}
          </button>
        )}
      </div>

      {/* ── Table ── */}
      <Table
        data={produits}
        loading={loading}
        onEdit={openEdit}
        onRestock={openRestock}
        onDelete={(id) => setDeleteConfirm(produits.find((p: any) => p.id === id))}
        columns={[
          {
            key: 'productName', label: t('produits.colProduct'),
            render: (p: any) => (
              <div className="flex items-center gap-3">
                  <p className="font-medium text-slate-800 text-sm">{p.productName}</p>
                  {p.description && (
                    <p className="text-xs text-slate-400 truncate max-w-[180px]">{p.description}</p>
                  )}
              </div>
            ),
          },
          {
            key: 'available', label: t('produits.colAvailable'), mobileLabel: t('produits.colAvailable'),
            render: (p: any) => <StockBadge qty={Number(p.available ?? 0)} />,
          },
          {
            key: 'quantityInProgress', label: t('produits.colInProgress'), mobileLabel: t('produits.colInProgress'),
            render: (p: any) => {
              const n = Number(p.quantityInProgress ?? 0);
              if (n === 0) return <span className="text-xs text-slate-300">—</span>;
              return (
                <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-700">
                  {t('produits.inOrders', { count: n })}
                </span>
              );
            },
          },
          {
            key: 'quantityDelivered', label: t('produits.colDelivered'), mobileLabel: t('produits.colDelivered'),
            hiddenOnMobile: true,
            render: (p: any) => {
              const n = Number(p.quantityDelivered ?? 0);
              if (n === 0) return <span className="text-xs text-slate-300">—</span>;
              return (
                <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                  {t('produits.shipped', { count: n })}
                </span>
              );
            },
          },
          {
            key: 'unitPrice', label: t('produits.colUnitPrice'), mobileLabel: t('produits.colPriceMobile'),
            render: (p: any) => (
              <span className="text-sm font-semibold text-slate-700">
                {Number(p.unitPrice).toFixed(3)}
                <span className="text-xs font-normal text-slate-400 ml-1">DT</span>
              </span>
            ),
          },
          {
            key: 'unitPriceTtc', label: t('produits.colTtc'), mobileLabel: t('produits.colTtc'),
            render: (p: any) => (
              <span className="text-sm font-bold text-emerald-700">
                {Number(p.unitPriceTtc ?? p.unitPrice).toFixed(3)}
                <span className="text-xs font-normal text-emerald-500 ml-1">DT</span>
              </span>
            ),
          },
          {
            key: 'createdAt', label: t('common.added'), mobileLabel: t('common.added'),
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
        title={editingProduit ? t('produits.editTitle') : t('produits.addTitle')}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
        submitLabel={editingProduit ? t('common.update') : t('produits.add')}
      >
        <div>
          <label className={labelCls}>{t('produits.nameLabel')}</label>
          <input type="text" className={`${inputCls} ${errors.productName ? errorFieldCls : ''}`} placeholder={t('produits.namePlaceholder')} {...field('productName')} />
          <FieldError text={errors.productName} />
        </div>
        {!editingProduit ? (
          <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t('produits.initialQty')}</label>
              <input type="number" className={`${inputCls} ${errors.quantity ? errorFieldCls : ''}`} placeholder="0" min="0" {...field('quantity')} />
              <FieldError text={errors.quantity} />
            </div>
            <div>
              <label className={labelCls}>{t('produits.unitPriceLabel')}</label>
              <input type="number" className={`${inputCls} ${errors.unitPrice ? errorFieldCls : ''}`} placeholder="0.000" min="0" step="0.001" {...field('unitPrice')} />
              <FieldError text={errors.unitPrice} />
            </div>
          </div>
          </>
        ) : (
          <>
            <div>
              <label className={labelCls}>{t('produits.unitPriceLabel')}</label>
              <input type="number" className={`${inputCls} ${errors.unitPrice ? errorFieldCls : ''}`} placeholder="0.000" min="0" step="0.001" {...field('unitPrice')} />
              <FieldError text={errors.unitPrice} />
            </div>
            <p className="text-[11px] text-slate-400 -mt-1">
              {t('produits.restockHint1')}<span className="font-semibold text-emerald-600">{t('produits.restockHintBold')}</span>{t('produits.restockHint2')}
            </p>
          </>
        )}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={`${labelCls} mb-0`}>{t('produits.taxesLabel')}</label>
            <button type="button" onClick={() => setFormData({ ...formData, taxes: [...formData.taxes, { name: '', rate: '' }] })}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
              + {t('produits.addTax')}
            </button>
          </div>
          {formData.taxes.length === 0 && <p className="text-xs text-slate-400">{t('produits.noTaxes')}</p>}
          <div className="space-y-2">
            {formData.taxes.map((tax, index) => (
              <div key={index} className="flex items-start gap-2">
                <div className="flex-1">
                  <input type="text" className={`${inputCls} ${errors[`tax-${index}-name`] ? errorFieldCls : ''}`} placeholder={t('produits.taxNamePlaceholder')}
                         value={tax.name} onChange={e => {
                           const taxes = [...formData.taxes]; taxes[index] = { ...tax, name: e.target.value }; setFormData({ ...formData, taxes });
                         }} />
                  <FieldError text={errors[`tax-${index}-name`]} />
                </div>
                <div className="w-28">
                  <div className="relative">
                    <input type="number" className={`${inputCls} pr-7 ${errors[`tax-${index}-rate`] ? errorFieldCls : ''}`} placeholder="19" min="0" step="0.01"
                           value={tax.rate} onChange={e => {
                             const taxes = [...formData.taxes]; taxes[index] = { ...tax, rate: e.target.value }; setFormData({ ...formData, taxes });
                           }} />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">%</span>
                  </div>
                  <FieldError text={errors[`tax-${index}-rate`]} />
                </div>
                <button type="button" aria-label={t('produits.removeTax')} onClick={() => setFormData({ ...formData, taxes: formData.taxes.filter((_, i) => i !== index) })}
                        className="mt-2.5 text-slate-400 hover:text-red-500 text-lg leading-none">×</button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between text-sm border-t border-slate-100 pt-2">
            <span className="text-slate-500">{t('produits.ttcLabel')}</span>
            <span className="font-bold text-emerald-700">
              {(Number(parseNum(formData.unitPrice) || 0) * (1 + formData.taxes.reduce((sum, tax) => sum + (parseNum(tax.rate) || 0), 0) / 100)).toFixed(3)} DT
            </span>
          </div>
        </div>
        <div>
          <label className={labelCls}>{t('common.description')}</label>
          <textarea className={textareaCls} placeholder={t('produits.descriptionPlaceholder')} rows={3} {...field('description')} />
        </div>
      </Modal>

      {/* ── Delete confirm ── */}
      <Modal open={!!deleteConfirm} title={t('produits.deleteTitle')}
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
              {t('common.deletePrefix')}<span className="text-indigo-600">{deleteConfirm?.productName}</span>{t('common.deleteSuffix')}
            </p>
            <p className="text-sm text-slate-400 mt-1">{t('common.cannotUndo')}</p>
          </div>
        </div>
      </Modal>

      {/* ── Restock Modal ── */}
      <Modal open={!!restockTarget} title={t('produits.restockTitle')}
             onClose={() => setRestockTarget(null)}
             onSubmit={handleRestock}
             loading={restockLoading}
             submitLabel={t('produits.restockSubmit')}>
        {restockTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 px-3 py-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981"
                     strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
                  <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
                  <line x1="12" y1="22.08" x2="12" y2="12"/>
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate">{restockTarget.productName}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  <span className="font-semibold text-slate-700">{restockTarget.quantity}</span> {t('produits.onHand')}
                  {Number(restockTarget.quantityInProgress ?? 0) > 0 && (
                    <> · <span className="text-blue-600 font-medium">{t('produits.inProgressCount', { count: restockTarget.quantityInProgress })}</span></>
                  )}
                </p>
              </div>
            </div>

            <div>
              <label className={labelCls}>{t('produits.unitsToAdd')}</label>
              <input
                type="number" min="1" step="1" autoFocus
                value={restockDelta}
                onChange={e => {
                  setRestockDelta(e.target.value);
                  if (restockError) setRestockError('');
                }}
                placeholder={t('produits.unitsPlaceholder')}
                className={`${inputCls} ${restockError ? errorFieldCls : ''}`}
              />
              <FieldError text={restockError} />
              {restockDelta && /^\d+$/.test(restockDelta) && parseInt(restockDelta, 10) > 0 && (
                <p className="text-xs text-slate-500 mt-1.5">
                  {t('produits.newTotalPre')}{' '}
                  <span className="font-semibold text-emerald-600">
                    {restockTarget.quantity + parseInt(restockDelta, 10)}
                  </span>{' '}{t('produits.newTotalPost')}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
};

export default ProduitsPage;