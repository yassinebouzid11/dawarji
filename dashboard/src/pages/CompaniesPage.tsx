import { useMemo, useRef, useState } from 'react';
import { getCompanies, createCompany, updateCompany, deleteCompany } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../contexts/AuthContext';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import Pagination from '../components/Pagination';
import { diff } from '../utils/diff';
import { useTranslation } from '../i18n/LanguageProvider';
import { EMAIL_RE, errorFieldCls } from '../utils/validation';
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

// ── Company avatar ────────────────────────────────────────────────────────────
const CompanyAvatar = ({ name }: { name: string }) => {
  const initials = name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const colors = [
    'bg-indigo-100 text-indigo-600', 'bg-violet-100 text-violet-600',
    'bg-blue-100 text-blue-600',     'bg-emerald-100 text-emerald-600',
    'bg-amber-100 text-amber-600',
  ];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${color}`}>
      {initials}
    </div>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────────
const CompaniesPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, loading, error, refetch } = useFetch(getCompanies);

  const [page, setPage]                   = useState(1);
  const [limit, setLimit]                 = useState(10);
  const [search, setSearch]               = useState('');
  const [modalOpen, setModalOpen]         = useState(false);
  const [editingCompany, setEditing]      = useState<any>(null);
  const [formLoading, setFormLoading]     = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [toast, setToast]                 = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const emptyForm = { name: '', email: '', phone: '', address: '' };
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const originalFormData = useRef(emptyForm);

  const allCompanies = data?.companies || [];

  const filtered = useMemo(() =>
    allCompanies.filter((c: any) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase())
    ),
    [allCompanies, search]
  );

  const total    = filtered.length;
  const pages    = Math.max(1, Math.ceil(total / limit));
  const paginated = filtered.slice((page - 1) * limit, page * limit);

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

  const openEdit = (company: any) => {
    setEditing(company);
    const data = { name: company.name, email: company.email, phone: company.phone || '', address: company.address || '' };
    setFormData(data);
    originalFormData.current = data;
    setErrors({});
    setModalOpen(true);
  };

  // Mirrors companySchema: name required, email required + well-formed.
  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.name.trim())  e.name  = t('validation.required');
    if (!formData.email.trim()) e.email = t('validation.required');
    else if (!EMAIL_RE.test(formData.email.trim())) e.email = t('validation.emailInvalid');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setFormLoading(true);
    try {
      if (editingCompany) {
        const changes = diff(originalFormData.current, formData);
        if (Object.keys(changes).length === 0) {
          showToast(t('common.noChanges'));
          setModalOpen(false);
          return;
        }
        await updateCompany(editingCompany.id, changes);
        showToast(t('companies.updated'));
      } else {
        await createCompany(formData);
        showToast(t('companies.addedMsg'));
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('companies.saveFailed'), 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteCompany(deleteConfirm.id);
      setPage(1);
      showToast(t('companies.deleted'));
      refetch();
    } catch {
      showToast(t('companies.deleteFailed'), 'error');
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

  // Guard: SUPER_ADMIN only
  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="p-8">
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-700">
          {t('companies.noPermission')}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{t('companies.title')}</h1>

        </div>
        <button onClick={openAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                           hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          {t('companies.add')}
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
          <input type="text" placeholder={t('companies.searchPlaceholder')} value={search}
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
        data={paginated}
        loading={loading}
        onEdit={openEdit}
        onDelete={(id) => setDeleteConfirm(allCompanies.find((c: any) => c.id === id))}
        columns={[
          {
            key: 'name', label: t('companies.colCompany'),
            render: (c: any) => (
              <div className="flex items-center gap-3">
                <CompanyAvatar name={c.name} />
                <div>
                  <p className="font-medium text-slate-800 text-sm">{c.name}</p>
                  <p className="text-xs text-slate-400">{c.email}</p>
                </div>
              </div>
            ),
          },
          {
            key: 'phone', label: t('common.phone'), mobileLabel: t('common.phone'),
            render: (c: any) => (
              <span className="text-sm text-slate-600">{c.phone || <span className="text-slate-300">—</span>}</span>
            ),
          },
          {
            key: 'address', label: t('common.address'), mobileLabel: t('common.address'),
            render: (c: any) => (
              <span className="text-sm text-slate-600">{c.address || <span className="text-slate-300">—</span>}</span>
            ),
          },
          {
            key: '_count.users', label: t('companies.colUsers'), mobileLabel: t('companies.colUsers'),
            hiddenOnMobile: true,
            render: (c: any) => (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
                  <circle cx="9" cy="7" r="4"/>
                  <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
                </svg>
                {c._count?.users ?? 0}
              </span>
            ),
          },
          {
            key: 'createdAt', label: t('common.added'), mobileLabel: t('common.added'),
            hiddenOnMobile: true,
            render: (c: any) => (
              <span className="text-xs text-slate-400">
                {c.createdAt ? new Date(c.createdAt).toLocaleDateString('fr-TN') : '—'}
              </span>
            ),
          },
        ]}
      />

      {/* ── Pagination ── */}
      <Pagination
        page={page} pages={pages} total={total} limit={limit}
        onChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
      />

      {/* ── Add / Edit Modal ── */}
      <Modal
        open={modalOpen}
        title={editingCompany ? t('companies.editTitle') : t('companies.addTitle')}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
        submitLabel={editingCompany ? t('common.update') : t('companies.add')}
      >
        <div>
          <label className={labelCls}>{t('companies.nameLabel')}</label>
          <input type="text" className={`${inputCls} ${errors.name ? errorFieldCls : ''}`} placeholder={t('companies.namePlaceholder')} {...field('name')} />
          <FieldError text={errors.name} />
        </div>
        <div>
          <label className={labelCls}>{t('companies.emailLabel')}</label>
          <input type="email" className={`${inputCls} ${errors.email ? errorFieldCls : ''}`} placeholder={t('companies.emailPlaceholder')} {...field('email')} />
          <FieldError text={errors.email} />
        </div>
        <div>
          <label className={labelCls}>{t('common.phone')}</label>
          <input type="tel" className={inputCls} placeholder={t('companies.phonePlaceholder')} {...field('phone')} />
        </div>
        <div>
          <label className={labelCls}>{t('common.address')}</label>
          <textarea className={textareaCls} placeholder={t('companies.addressPlaceholder')} rows={3} {...field('address')} />
        </div>
      </Modal>

      {/* ── Delete confirm ── */}
      <Modal open={!!deleteConfirm} title={t('companies.deleteTitle')}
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
              {t('common.deletePrefix')}<span className="text-indigo-600">{deleteConfirm?.name}</span>{t('common.deleteSuffix')}
            </p>
            <p className="text-sm text-slate-400 mt-1">
              {t('companies.deleteBody')}
            </p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default CompaniesPage;