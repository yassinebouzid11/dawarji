import { useEffect, useMemo, useRef, useState } from 'react';
import { getUsers, createUser, updateUser, deleteUser, getCompanies } from '../services/api';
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
const selectCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition cursor-pointer
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  disabled:opacity-50 disabled:cursor-not-allowed`;
const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';

// ── Role badge ────────────────────────────────────────────────────────────────
// Badge colour per role; labels come from the locale files (roles.X).
const roleCls: Record<string, string> = {
  REPARTITEUR     : 'bg-amber-100  text-amber-700',
  TRANSPORTEUR    : 'bg-green-100  text-green-700',
};
// Roles that can be filtered/selected in this page's dropdowns.
const filterableRoles = Object.keys(roleCls);

const RoleBadge = ({ role }: { role: string }) => {
  const { t } = useTranslation();
  const cls = roleCls[role] ?? 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${cls}`}>
      {t(`roles.${role}`)}
    </span>
  );
};

// ── Avatar ────────────────────────────────────────────────────────────────────
const Avatar = ({ name }: { name: string }) => {
  const initials = name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const colors = [
    'bg-indigo-100 text-indigo-600', 'bg-violet-100 text-violet-600',
    'bg-pink-100 text-pink-600',     'bg-amber-100 text-amber-600',
    'bg-emerald-100 text-emerald-600',
  ];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${color}`}>
      {initials}
    </div>
  );
};

// ── Role hierarchy ────────────────────────────────────────────────────────────
const roleMap: Record<string, string[]> = {
  SUPER_ADMIN     : ['COMPANY_MANAGER'],
  COMPANY_MANAGER : ['REPARTITEUR', 'TRANSPORTEUR'],
  REPARTITEUR     : ['TRANSPORTEUR'],
};

// ── Page ──────────────────────────────────────────────────────────────────────
const UsersPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, loading, error, refetch } = useFetch(getUsers);

  const [page, setPage]               = useState(1);
  const [limit, setLimit]             = useState(10);
  const [search, setSearch]           = useState('');
  const [roleFilter, setRoleFilter]   = useState('');
  const [modalOpen, setModalOpen]     = useState(false);
  const [editingUser, setEditing]     = useState<any>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<any>(null);
  const [companies, setCompanies]     = useState<any[]>([]);
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const allowedRoles = user ? roleMap[user.role] || [] : [];
  const defaultRole  = allowedRoles[0] || 'TRANSPORTEUR';

  const emptyForm = { name: '', email: '', password: '', role: defaultRole, companyId: '' };
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const originalFormData = useRef(emptyForm);

  // Fetch companies for SUPER_ADMIN dropdown
  useEffect(() => {
    if (user?.role === 'SUPER_ADMIN') {
      getCompanies()
        .then(res => setCompanies(res.data.companies || []))
        .catch(() => {});
    }
  }, [user?.role]);

  const allUsers = data?.users || [];

  // Filter + paginate client-side (API has no search/pagination params)
  const filtered = useMemo(() => allUsers.filter((u: any) => {
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
                        u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole   = roleFilter ? u.role === roleFilter : true;
    return matchSearch && matchRole;
  }), [allUsers, search, roleFilter]);

  const total    = filtered.length;
  const pages    = Math.max(1, Math.ceil(total / limit));
  const paginated = filtered.slice((page - 1) * limit, page * limit);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const openAdd = () => {
    setEditing(null);
    const data = { ...emptyForm, role: defaultRole };
    setFormData(data);
    originalFormData.current = data;
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (u: any) => {
    setEditing(u);
    const data = { name: u.name, email: u.email, password: '', role: u.role, companyId: u.companyId?.toString() || '' };
    setFormData(data);
    originalFormData.current = data;
    setErrors({});
    setModalOpen(true);
  };

  // Mirrors userSchema: name + email required, email well-formed, password
  // required (min 6) on create; optional on edit but still enforces min 6 when
  // the user types something.
  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.name.trim())  e.name  = t('validation.required');
    if (!formData.email.trim()) e.email = t('validation.required');
    else if (!EMAIL_RE.test(formData.email.trim())) e.email = t('validation.emailInvalid');
    if (!editingUser) {
      if (!formData.password)             e.password = t('validation.required');
      else if (formData.password.length < 6) e.password = t('validation.passwordMin');
    } else if (formData.password && formData.password.length < 6) {
      e.password = t('validation.passwordMin');
    }
    if (user?.role === 'SUPER_ADMIN' && !editingUser && !formData.companyId) {
      e.companyId = t('validation.required');
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setFormLoading(true);
    try {
      if (editingUser) {
        const changes = diff(originalFormData.current, formData);
        if (Object.keys(changes).length === 0) {
          showToast(t('common.noChanges'));
          setModalOpen(false);
          return;
        }
        await updateUser(editingUser.id, changes);
        showToast(t('users.updated'));
      } else {
        // companyId is a string in the form state (select value); the API
        // expects a number, so coerce on the way out.
        await createUser({
          ...formData,
          companyId: formData.companyId ? parseInt(formData.companyId, 10) : undefined,
        });
        showToast(t('users.addedMsg'));
      }
      refetch();
      setModalOpen(false);
    } catch (err: any) {
      // Backend flags the offending field (currently just `email` on unique
      // violations); route those into the inline error so the modal stays open
      // and the input turns red instead of a transient toast.
      const field = err?.response?.data?.field;
      if (field === 'email' && err?.response?.status === 409) {
        setErrors({ ...errors, email: t('validation.emailAlreadyTaken') });
      } else {
        showToast(err?.response?.data?.message || t('users.saveFailed'), 'error');
      }
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteUser(deleteConfirm.id);
      setPage(1);
      showToast(t('users.deleted'));
      refetch();
    } catch {
      showToast(t('users.deleteFailed'), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  const field = (key: keyof typeof formData) => ({
    value: formData[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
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
          <h1 className="text-xl font-bold text-slate-800">{t('users.title')}</h1>

        </div>
        {allowedRoles.length > 0 && (
          <button onClick={openAdd}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                             hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto"
                  style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            {user?.role === 'SUPER_ADMIN' ? t('users.addCompanyManager') : user?.role === 'COMPANY_MANAGER' ? t('users.addUser') : t('users.addTransporter')}
          </button>
        )}
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
          {error}
        </div>
      )}

      {allowedRoles.length === 0 ? (
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-700">
          {t('users.noPermission')}
        </div>
      ) : (
        <>
          {/* ── Filters ── */}
          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            {/* Search */}
            <div className="relative flex-1 max-w-sm">
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" width="15" height="15"
                   viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                   strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
              </svg>
              <input type="text" placeholder={t('users.searchPlaceholder')} value={search}
                     onChange={e => { setSearch(e.target.value); setPage(1); }}
                     className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                                text-slate-700 placeholder:text-slate-400 outline-none transition
                                focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
            </div>

            {/* Role filter */}
            { user?.role !== 'SUPER_ADMIN' && (
              <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm
                               text-slate-600 outline-none cursor-pointer transition
                               focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">
              <option value="">{t('users.allRoles')}</option>
              {filterableRoles.map(key => (
                <option key={key} value={key}>{t(`roles.${key}`)}</option>
              ))}
            </select>
            )}

            {(search || roleFilter) && (
              <button onClick={() => { setSearch(''); setRoleFilter(''); setPage(1); }}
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
            onDelete={(id) => setDeleteConfirm(allUsers.find((u: any) => u.id === id))}
            columns={[
              {
                key: 'name', label: t('users.colUser'),
                render: (u: any) => (
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} />
                    <div>
                      <p className="font-medium text-slate-800 text-sm">{u.name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </div>
                  </div>
                ),
              },
              {
                key: 'role', label: t('common.role'), mobileLabel: t('common.role'),
                render: (u: any) => <RoleBadge role={u.role} />,
              },
              {
                key: 'company.name', label: t('common.company'), mobileLabel: t('common.company'),
                hiddenOnMobile: false,
                render: (u: any) => (
                  <span className="text-sm text-slate-600">
                    {u.company?.name ?? <span className="text-slate-300">—</span>}
                  </span>
                ),
              },
              {
                key: 'createdAt', label: t('common.added'), mobileLabel: t('common.added'),
                hiddenOnMobile: true,
                render: (u: any) => (
                  <span className="text-xs text-slate-400">
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString('fr-TN') : '—'}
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
        </>
      )}

      {/* ── Add / Edit Modal ── */}
      <Modal
        open={modalOpen}
        title={editingUser ? t('users.editTitle') : (user?.role === 'SUPER_ADMIN' ? t('users.addCompanyManager') : t('users.addUser'))}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={formLoading}
        submitLabel={editingUser ? t('common.update') : t('users.addUser')}
      >
        <div>
          <label className={labelCls}>{t('users.nameLabel')}</label>
          <input type="text" className={`${inputCls} ${errors.name ? errorFieldCls : ''}`} placeholder={t('users.namePlaceholder')} {...field('name')} />
          <FieldError text={errors.name} />
        </div>
        <div>
          <label className={labelCls}>{t('users.emailLabel')}</label>
          <input type="email" className={`${inputCls} ${errors.email ? errorFieldCls : ''}`} placeholder={t('users.emailPlaceholder')} {...field('email')} />
          <FieldError text={errors.email} />
        </div>
        {!editingUser && (
          <div>
            <label className={labelCls}>{t('users.passwordLabel')}</label>
            <input type="password" className={`${inputCls} ${errors.password ? errorFieldCls : ''}`} placeholder={t('users.passwordPlaceholder')} {...field('password')} />
            <FieldError text={errors.password} />
          </div>
        )}
        {editingUser && (user?.role === 'SUPER_ADMIN' || user?.role === 'COMPANY_MANAGER' || user?.role === 'REPARTITEUR') && (
          <div>
            <label className={labelCls}>{t('users.newPasswordLabel')}</label>
            <input
              type="password"
              className={`${inputCls} ${errors.password ? errorFieldCls : ''}`}
              placeholder={t('users.newPasswordPlaceholder')}
              minLength={6}
              {...field('password')}
            />
            <FieldError text={errors.password} />
            <p className="text-[11px] text-slate-400 mt-1.5">{t('users.newPasswordHint')}</p>
          </div>
        )}
        {/* Role select only when the creator can actually choose between roles.
            SUPER_ADMIN → COMPANY_MANAGER only, REPARTITEUR → TRANSPORTEUR only:
            no choice, so the select is hidden (formData.role stays defaulted). */}
        {allowedRoles.length > 1 && (
          <div>
            <label className={labelCls}>{t('common.role')}</label>
            <select className={selectCls} {...field('role')}>
              {allowedRoles.map(role => (
                <option key={role} value={role}>{t(`roles.${role}`)}</option>
              ))}
            </select>
          </div>
        )}
        {user?.role === 'SUPER_ADMIN' && (
          <div>
            <label className={labelCls}>{t('users.companyLabel')} {!editingUser && '*'}</label>
            <select className={`${selectCls} ${errors.companyId ? errorFieldCls : ''}`} {...field('companyId')}>
              <option value="">{t('users.selectCompany')}</option>
              {companies.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <FieldError text={errors.companyId} />
          </div>
        )}
      </Modal>

      {/* ── Delete confirm ── */}
      <Modal open={!!deleteConfirm} title={t('users.deleteTitle')}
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
            <p className="text-sm text-slate-400 mt-1">{t('common.cannotUndo')}</p>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default UsersPage;