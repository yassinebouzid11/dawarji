import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { updateUser, getCompanyById } from '../services/api';
import Toast from '../components/Toast';
import { useTranslation } from '../i18n/LanguageProvider';
import { EMAIL_RE, errorFieldCls } from '../utils/validation';
import FieldError from '../components/FieldError';

// ── Styles (match the rest of the dashboard) ──────────────────────────────────
const inputCls = `w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50
  text-sm text-slate-800 outline-none transition
  focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:bg-white
  placeholder:text-slate-400`;
const labelCls = 'block text-xs font-medium text-slate-500 mb-1.5';
const cardCls  = 'bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sm:p-6';

const roleCls: Record<string, string> = {
  SUPER_ADMIN     : 'bg-violet-100 text-violet-700',
  COMPANY_MANAGER : 'bg-blue-100   text-blue-700',
  REPARTITEUR     : 'bg-amber-100  text-amber-700',
  TRANSPORTEUR    : 'bg-green-100  text-green-700',
};

const ProfilePage = () => {
  const { user, token, login } = useAuth();
  const { t } = useTranslation();

  const [companyName, setCompanyName] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // Account form
  const [name, setName]   = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [savingAccount, setSavingAccount] = useState(false);

  // Password form
  const [currentPwd, setCurrentPwd] = useState('');
  const [pwd, setPwd]           = useState('');
  const [pwdConfirm, setPwdConf] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [accountErrors, setAccountErrors] = useState<{ name?: string; email?: string }>({});
  const [pwdErrors, setPwdErrors]         = useState<{ currentPwd?: string; pwd?: string; pwdConfirm?: string }>({});

  useEffect(() => {
    if (user?.companyId) {
      getCompanyById(user.companyId)
        .then(res => setCompanyName(res.data.company.name))
        .catch(() => {});
    }
  }, [user?.companyId]);

  if (!user) return null;

  const roleLabel = t(`roles.${user.role}`);
  const roleBadgeCls = roleCls[user.role] ?? 'bg-slate-100 text-slate-600';
  const initials = user.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const accountDirty = name.trim() !== user.name || email.trim() !== user.email;

  const saveAccount = async () => {
    const errs: { name?: string; email?: string } = {};
    if (!name.trim())  errs.name  = t('validation.required');
    if (!email.trim()) errs.email = t('validation.required');
    else if (!EMAIL_RE.test(email.trim())) errs.email = t('validation.emailInvalid');
    setAccountErrors(errs);
    if (Object.keys(errs).length) return;
    setSavingAccount(true);
    try {
      const res = await updateUser(user.id, { name: name.trim(), email: email.trim() });
      // Keep the auth context (and the sidebar) in sync.
      login({ ...user, name: res.data.name, email: res.data.email }, token!);
      showToast(t('profile.updated'));
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('profile.updateFailed'), 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const savePassword = async () => {
    const errs: { currentPwd?: string; pwd?: string; pwdConfirm?: string } = {};
    if (!currentPwd)         errs.currentPwd = t('validation.required');
    if (!pwd)                errs.pwd        = t('validation.required');
    else if (pwd.length < 6) errs.pwd        = t('validation.passwordMin');
    if (pwd && pwd !== pwdConfirm) errs.pwdConfirm = t('validation.passwordsDontMatch');
    setPwdErrors(errs);
    if (Object.keys(errs).length) return;
    setSavingPwd(true);
    try {
      await updateUser(user.id, { currentPassword: currentPwd, password: pwd });
      setCurrentPwd('');
      setPwd('');
      setPwdConf('');
      showToast(t('profile.passwordChanged'));
    } catch (err: any) {
      showToast(err?.response?.data?.message || t('profile.changePasswordFailed'), 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full max-w-3xl">

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">{t('profile.title')}</h1>
        <p className="text-sm text-slate-400 mt-0.5">{t('profile.subtitle')}</p>
      </div>

      {/* ── Identity card ── */}
      <div className={`${cardCls} flex items-center gap-4 mb-5`}>
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-lg font-bold text-white flex-shrink-0"
             style={{ background: 'linear-gradient(135deg,#6c63ff,#a78bfa)' }}>
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-lg font-bold text-slate-800 truncate">{user.name}</p>
          <p className="text-sm text-slate-400 truncate">{user.email}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className={`inline-block text-[10px] font-semibold px-2.5 py-1 rounded-full ${roleBadgeCls}`}>
              {roleLabel}
            </span>
            <span className="text-xs text-slate-400">
              {companyName ?? (user.companyId ? t('profile.companyNum', { id: user.companyId }) : '—')}
            </span>
          </div>
        </div>
      </div>

      {/* ── Account information ── */}
      <div className={`${cardCls} mb-5`}>
        <h2 className="text-sm font-bold text-slate-800 mb-4">{t('profile.accountInfo')}</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{t('profile.fullName')}</label>
            <input
              className={`${inputCls} ${accountErrors.name ? errorFieldCls : ''}`}
              value={name}
              onChange={e => { setName(e.target.value); if (accountErrors.name) setAccountErrors({ ...accountErrors, name: undefined }); }}
              placeholder={t('profile.fullNamePlaceholder')}
            />
            <FieldError text={accountErrors.name} />
          </div>
          <div>
            <label className={labelCls}>{t('profile.email')}</label>
            <input
              className={`${inputCls} ${accountErrors.email ? errorFieldCls : ''}`}
              type="email"
              value={email}
              onChange={e => { setEmail(e.target.value); if (accountErrors.email) setAccountErrors({ ...accountErrors, email: undefined }); }}
              placeholder="you@example.com"
            />
            <FieldError text={accountErrors.email} />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            onClick={saveAccount}
            disabled={!accountDirty || savingAccount}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all
                       hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}
          >
            {savingAccount ? t('profile.saving') : t('profile.saveChanges')}
          </button>
        </div>
      </div>

      {/* ── Security ── */}
      <div className={cardCls}>
        <h2 className="text-sm font-bold text-slate-800 mb-1">{t('profile.security')}</h2>
        <p className="text-xs text-slate-400 mb-4">{t('profile.securityHint')}</p>
        <div className="mb-4">
          <label className={labelCls}>{t('profile.currentPassword')}</label>
          <input
            className={`${inputCls} ${pwdErrors.currentPwd ? errorFieldCls : ''}`}
            type="password"
            value={currentPwd}
            onChange={e => { setCurrentPwd(e.target.value); if (pwdErrors.currentPwd) setPwdErrors({ ...pwdErrors, currentPwd: undefined }); }}
            placeholder="••••••"
            autoComplete="current-password"
          />
          <FieldError text={pwdErrors.currentPwd} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{t('profile.newPassword')}</label>
            <input
              className={`${inputCls} ${pwdErrors.pwd ? errorFieldCls : ''}`}
              type="password"
              value={pwd}
              onChange={e => { setPwd(e.target.value); if (pwdErrors.pwd) setPwdErrors({ ...pwdErrors, pwd: undefined }); }}
              placeholder="••••••"
              autoComplete="new-password"
            />
            <FieldError text={pwdErrors.pwd} />
          </div>
          <div>
            <label className={labelCls}>{t('profile.confirmPassword')}</label>
            <input
              className={`${inputCls} ${pwdErrors.pwdConfirm ? errorFieldCls : ''}`}
              type="password"
              value={pwdConfirm}
              onChange={e => { setPwdConf(e.target.value); if (pwdErrors.pwdConfirm) setPwdErrors({ ...pwdErrors, pwdConfirm: undefined }); }}
              placeholder="••••••"
              autoComplete="new-password"
            />
            <FieldError text={pwdErrors.pwdConfirm} />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            onClick={savePassword}
            disabled={!currentPwd || !pwd || !pwdConfirm || savingPwd}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all
                       hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}
          >
            {savingPwd ? t('profile.updating') : t('profile.changePassword')}
          </button>
        </div>
      </div>

    </div>
  );
};

export default ProfilePage;
