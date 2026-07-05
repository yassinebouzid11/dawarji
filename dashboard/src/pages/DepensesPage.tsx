import { useRef, useState } from 'react';
import { getDepenses, createDepense, updateDepense, deleteDepense } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';
import { diff } from '../utils/diff';
import { useTranslation } from '../i18n/LanguageProvider';
import { errorFieldCls, parseNum } from '../utils/validation';
import FieldError from '../components/FieldError';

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

// ── Page ──────────────────────────────────────────────────────────────────────
const DepensesPage = () => {
  const { t } = useTranslation();
  const [page, setPage]               = useState(1);
  const [limit, setLimit]             = useState(10);
  const [search, setSearch]           = useState('');
  const [startDate, setStartDate]     = useState('');
  const [endDate, setEndDate]         = useState('');
  const [modalOpen, setModalOpen]     = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsDepense, setDetails]  = useState<any>(null);
  const [editingDepense, setEditing]  = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const emptyForm = { description: '', localisation: '', amount: '' };
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const originalFormData = useRef(emptyForm);

  const { data, loading, error, refetch } = useFetch(
    () => getDepenses(page, limit, startDate || undefined, endDate || undefined, search || undefined),
    [page, limit, startDate, endDate, search]
  );

  const depenses   = data?.depenses   || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  const hasFilters = !!(search || startDate || endDate);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const clearFilters = () => {
    setSearch(''); setStartDate(''); setEndDate(''); setPage(1);
  };

  const openAdd = () => {
    setEditing(null);
    setFormData(emptyForm);
    originalFormData.current = emptyForm;
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (d: any) => {
    setEditing(d);
    const data = {
      description : d.description  || '',
      localisation: d.localisation || '',
      amount      : String(d.amount ?? ''),
    };
    setFormData(data);
    originalFormData.current = data;
    setErrors({});
    setModalOpen(true);
  };

  // Mirrors depenseSchema: amount required (>=0). Backend's rule is amount >= 0
  // but a zero expense is almost never intentional, so we require > 0 here.
  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.description.trim()) e.description = t('validation.required');
    const amt = parseNum(formData.amount);
    if (amt == null)   e.amount = t('validation.required');
    else if (amt <= 0) e.amount = t('validation.minPositive');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setFormLoading(true);
    try {
      if (editingDepense) {
        // Compute diff against original. amount needs special handling — compare
        // by numeric value, not string, so "10" vs "10.0" doesn't count as a change.
        const changes: any = diff(originalFormData.current, formData);
        if ('amount' in changes) {
          const parsed = parseFloat(formData.amount);
          if (!isNaN(parsed)) changes.amount = parsed;
          else delete changes.amount;
        }
        if (Object.keys(changes).length === 0) {
          showToast(t('common.noChanges'));
          setModalOpen(false);
          return;
        }
        await updateDepense(editingDepense.id, changes);
        showToast(t('expenses.updated'));
      } else {
        await createDepense({ ...formData, amount: parseFloat(formData.amount) || 0 });
        showToast(t('expenses.addedMsg'));
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('expenses.saveFailed'), 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteDepense(deleteConfirm.id);
      setPage(1);
      showToast(t('expenses.deleted'));
      refetch();
    } catch {
      showToast(t('expenses.deleteFailed'), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  const field = (key: keyof typeof formData) => ({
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
          <h1 className="text-xl font-bold text-slate-800">{t('expenses.title')}</h1>
        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          {t('expenses.add')}
        </button>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* ── Filters ── */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5 flex-wrap overflow-hidden">

        {/* Search by name */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="15" height="15"
               viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
               strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input type="text" placeholder={t('expenses.searchPlaceholder')} value={search}
                 onChange={e => { setSearch(e.target.value); setPage(1); }}
                 className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-700 placeholder:text-slate-400 outline-none transition
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        </div>

        {/* Date range */}
        <div className="flex items-center gap-2 min-w-0 overflow-x-auto pb-0.5 pr-1">
          <input type="date" value={startDate}
                 onChange={e => { setStartDate(e.target.value); setPage(1); }}
                 className="min-w-0 flex-1 px-2 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-600 outline-none transition cursor-pointer
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
          <span className="text-slate-300 text-sm flex-shrink-0">→</span>
          <input type="date" value={endDate}
                 onChange={e => { setEndDate(e.target.value); setPage(1); }}
                 className="min-w-0 flex-1 px-2 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                            text-slate-600 outline-none transition cursor-pointer
                            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        </div>

        {/* Clear */}
        {hasFilters && (
          <button onClick={clearFilters}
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
        data={depenses}
        loading={loading}
        onDetails={(d) => { setDetails(d); setDetailsOpen(true); }}
        onEdit={openEdit}
        onDelete={(id) => setDeleteConfirm(depenses.find((d: any) => d.id === id))}
        columns={[
          {
            key: 'description', label: t('expenses.colExpense'),
            render: (d: any) => (
              <div>
                <p className="font-medium text-slate-800 text-sm">{d.description}</p>
                {d.localisation && (
                  <div className="flex items-center gap-1 mt-0.5">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#94a3b8"
                         strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/>
                      <circle cx="12" cy="10" r="3"/>
                    </svg>
                    <p className="text-xs text-slate-400">{d.localisation}</p>
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'user.name', label: t('expenses.colSpender'), mobileLabel: t('expenses.colSpender'),
            render: (d: any) => (
              <span className="text-sm text-slate-600">
                {d.user?.name ?? <span className="text-slate-300">—</span>}
              </span>
            ),
          },
          {
            key: 'amount', label: t('common.amount'), mobileLabel: t('common.amount'),
            render: (d: any) => (
              <span className="text-sm font-semibold text-slate-700">
                {Number(d.amount).toFixed(3)}
                <span className="text-xs font-normal text-slate-400 ml-1">DT</span>
              </span>
            ),
          },
          {
            key: 'date', label: t('common.date'), mobileLabel: t('common.date'),
            
            render: (d: any) => (
              <span className="text-xs text-slate-400">
                {d.date ? d.date : '—'}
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

      {/* ── Details Modal ── */}
      <Modal open={detailsOpen} title={t('expenses.detailsTitle')}
             onClose={() => setDetailsOpen(false)} hideFooter>
        {detailsDepense && (
          <div className="space-y-4">
            {/* Meta grid */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: t('expenses.spender'), value: detailsDepense.user?.name },
                { label: t('common.date'),    value: detailsDepense.date },
                { label: t('common.amount'),  value: (
                  <span>
                    {Number(detailsDepense.amount).toFixed(3)}
                    <span className="text-xs font-normal text-slate-400 ml-1">DT</span>
                  </span>
                ) },
                { label: t('common.location'), value: detailsDepense.localisation },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{label}</p>
                  <div className="text-sm font-medium text-slate-800">{value ?? '—'}</div>
                </div>
              ))}
            </div>

            {/* Description */}
            {detailsDepense.description && (
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('common.description')}</p>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{detailsDepense.description}</p>
              </div>
            )}

            {/* GPS coordinates with map link */}
            {detailsDepense.latitude != null && detailsDepense.longitude != null && (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-indigo-100 bg-indigo-50">
                <div className="flex items-center gap-2 min-w-0">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366f1"
                       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                  </svg>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500">GPS</p>
                    <p className="text-xs font-mono text-indigo-700 truncate">
                      {Number(detailsDepense.latitude).toFixed(5)}, {Number(detailsDepense.longitude).toFixed(5)}
                    </p>
                  </div>
                </div>
                <a
                  href={`https://www.google.com/maps?q=${detailsDepense.latitude},${detailsDepense.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold
                             text-white hover:opacity-90 active:scale-[0.98] transition-all"
                  style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' }}
                >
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
        )}
      </Modal>

      {/* ── Add / Edit Modal ── */}
      <Modal
        open={modalOpen}
        title={editingDepense ? t('expenses.editTitle') : t('expenses.addTitle')}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
        submitLabel={editingDepense ? t('common.update') : t('expenses.add')}
      >
        <div>
          <label className={labelCls}>{t('expenses.descriptionLabel')}</label>
          <textarea className={`${textareaCls} ${errors.description ? errorFieldCls : ''}`} placeholder={t('expenses.descriptionPlaceholder')} rows={3} {...field('description')} />
          <FieldError text={errors.description} />
        </div>
        <div>
          <label className={labelCls}>{t('expenses.locationLabel')}</label>
          <input type="text" className={inputCls} placeholder={t('expenses.locationPlaceholder')} {...field('localisation')} />
        </div>
        <div>
          <label className={labelCls}>{t('expenses.amountLabel')}</label>
          <input type="number" className={`${inputCls} ${errors.amount ? errorFieldCls : ''}`} placeholder="0.000" min="0" step="0.001" {...field('amount')} />
          <FieldError text={errors.amount} />
        </div>
      </Modal>

      {/* ── Delete confirm ── */}
      <Modal open={!!deleteConfirm} title={t('expenses.deleteTitle')}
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
              {t('common.deletePrefix')}<span className="text-indigo-600">"{deleteConfirm?.description}"</span>{t('common.deleteSuffix')}
            </p>
            <p className="text-sm text-slate-400 mt-1">{t('common.cannotUndo')}</p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default DepensesPage;