import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login as loginApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../i18n/LanguageProvider';

// Matches the shape RFC 5322 covers in practice — good enough to save the
// server a round-trip on obvious typos, without over-engineering.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LoginPage = () => {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [emailError, setEmailError]       = useState('');
  const [passwordError, setPasswordError] = useState('');
  const navigate = useNavigate();
  const { login } = useAuth();
  const { t } = useTranslation();

  const validate = (): boolean => {
    const trimmed = email.trim();
    let emailErr = '';
    let pwdErr   = '';
    if (!trimmed)               emailErr = t('login.emailRequired');
    else if (!EMAIL_RE.test(trimmed)) emailErr = t('login.emailInvalid');
    if (!password)              pwdErr   = t('login.passwordRequired');
    setEmailError(emailErr);
    setPasswordError(pwdErr);
    return !emailErr && !pwdErr;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validate()) return;
    setLoading(true);
    try {
      const { data } = await loginApi({ email: email.trim(), password });
      login(data.user, data.token);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.message || t('login.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&display=swap');
        .font-sora { font-family: 'Sora', sans-serif; }
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes floatY {
          from { transform: translateY(0px); }
          to   { transform: translateY(-10px); }
        }
        @keyframes shake {
          0%,100% { transform: translateX(0); }
          25%      { transform: translateX(-6px); }
          75%      { transform: translateX(6px); }
        }
        .animate-card-in  { animation: cardIn  0.5s cubic-bezier(.22,.68,0,1.2) both; }
        .animate-float    { animation: floatY  3.5s ease-in-out infinite alternate; }
        .animate-shake    { animation: shake   0.35s ease; }
        .input-field {
          width: 100%;
          padding: 11px 14px;
          border: 1.5px solid #e5e7f0;
          border-radius: 12px;
          font-size: 14px;
          font-family: 'Sora', sans-serif;
          color: #1a1a2e;
          background: #fafafe;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .input-field::placeholder { color: #c0c0d8; }
        .input-field:focus {
          border-color: #6c63ff;
          box-shadow: 0 0 0 3.5px rgba(108,99,255,0.13);
          background: #fff;
        }
      `}</style>

      {/* Page background */}
      <div className="font-sora min-h-screen flex items-center justify-center bg-indigo-50 px-4 py-8">

        {/* Card */}
        <div className="animate-card-in flex w-full max-w-3xl min-h-[480px] bg-white rounded-3xl overflow-hidden shadow-2xl shadow-indigo-200">

          {/* ── Left panel ── */}
          <div className="hidden md:flex flex-col flex-1 relative overflow-hidden items-center justify-center p-10"
               style={{ background: 'linear-gradient(145deg,#6c63ff 0%,#8b85ff 55%,#a78bfa 100%)' }}>

            {/* Decorative circles */}
            <div className="absolute -top-14 -left-14 w-52 h-52 rounded-full bg-white/[.07]" />
            <div className="absolute -bottom-10 -right-10 w-40 h-40 rounded-full bg-white/[.05]" />

            {/* Brand */}
            <div className="absolute top-5 left-5 flex items-center gap-2 z-10">
              <div className="w-8 h-8 rounded-xl bg-white/25 flex items-center justify-center">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="3" width="15" height="13" rx="2"/>
                  <path d="M16 8h4l3 5v3h-7V8z"/>
                  <circle cx="5.5" cy="18.5" r="2.5"/>
                  <circle cx="18.5" cy="18.5" r="2.5"/>
                </svg>
              </div>
              <span className="text-white text-sm font-semibold uppercase tracking-widest">Dawarji</span>
            </div>

            {/* Illustration */}
            <svg className="animate-float relative z-10 w-full max-w-[270px]"
                 viewBox="0 0 280 240" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="140" cy="205" rx="100" ry="18" fill="rgba(255,255,255,0.1)"/>
              <rect x="40" y="155" width="9" height="9" rx="1.5" fill="rgba(255,255,255,0.2)" transform="rotate(45 44 159)"/>
              <rect x="225" y="70" width="7" height="7" rx="1" fill="rgba(255,255,255,0.15)" transform="rotate(45 228 73)"/>
              <rect x="55" y="52" width="10" height="10" rx="1.5" fill="rgba(255,255,255,0.18)" transform="rotate(45 60 57)"/>
              <rect x="245" y="165" width="8" height="8" rx="1" fill="rgba(255,255,255,0.18)" transform="rotate(45 249 169)"/>
              <rect x="70" y="60" width="150" height="108" rx="9" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.38)" strokeWidth="1.5"/>
              <rect x="79" y="69" width="132" height="90" rx="6" fill="rgba(255,255,255,0.22)"/>
              <rect x="88" y="80" width="74" height="6" rx="3" fill="rgba(255,255,255,0.55)"/>
              <rect x="88" y="93" width="50" height="4.5" rx="2" fill="rgba(255,255,255,0.3)"/>
              <rect x="88" y="105" width="112" height="4.5" rx="2" fill="rgba(255,255,255,0.2)"/>
              <rect x="88" y="116" width="94" height="4.5" rx="2" fill="rgba(255,255,255,0.2)"/>
              <rect x="88" y="127" width="66" height="4.5" rx="2" fill="rgba(255,255,255,0.2)"/>
              <rect x="88" y="140" width="38" height="11" rx="4" fill="rgba(255,255,255,0.35)"/>
              <rect x="133" y="168" width="14" height="18" rx="3" fill="rgba(255,255,255,0.22)"/>
              <rect x="118" y="184" width="44" height="6" rx="3" fill="rgba(255,255,255,0.18)"/>
              <circle cx="200" cy="82" r="20" fill="#4ade80"/>
              <path d="M191 82 l6 6 l12-13" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <g transform="translate(42,92)">
                <rect x="0" y="11" width="32" height="24" rx="5" fill="#60a5fa" opacity="0.85"/>
                <path d="M5.5 11V7.5a10.5 10.5 0 0 1 21 0V11" stroke="#60a5fa" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.7"/>
                <circle cx="16" cy="22" r="3.5" fill="white" opacity="0.7"/>
                <rect x="14.5" y="22" width="3" height="5" rx="1" fill="white" opacity="0.6"/>
              </g>
              <g transform="translate(186,143)">
                <rect x="0" y="0" width="44" height="54" rx="6" fill="white" opacity="0.22"/>
                <rect x="7" y="11" width="30" height="4" rx="2" fill="white" opacity="0.5"/>
                <rect x="7" y="21" width="22" height="4" rx="2" fill="white" opacity="0.35"/>
                <rect x="7" y="31" width="26" height="4" rx="2" fill="white" opacity="0.35"/>
                <rect x="7" y="41" width="14" height="6" rx="2" fill="#fb923c" opacity="0.75"/>
              </g>
            </svg>
          </div>

          {/* ── Right panel ── */}
          <div className="flex flex-col flex-1 justify-center px-10 py-12">

            <h1 className="text-2xl font-bold text-[#1a1a2e] mb-1">{t('login.welcome')}</h1>
            <p className="text-sm text-slate-400 mb-8">{t('login.subtitle')}</p>

            {error && (
              <div className="animate-shake mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Email */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">{t('login.email')}</label>
                <input
                  type="email"
                  className="input-field"
                  style={emailError ? { borderColor: '#f87171', background: '#fff5f5' } : undefined}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  autoComplete="email"
                  aria-invalid={!!emailError}
                />
                {emailError && (
                  <p className="mt-1.5 text-xs text-red-600" role="alert">{emailError}</p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">{t('login.password')}</label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    className="input-field pr-11"
                    style={passwordError ? { borderColor: '#f87171', background: '#fff5f5' } : undefined}
                    placeholder={t('login.passwordPlaceholder')}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (passwordError) setPasswordError('');
                    }}
                    autoComplete="current-password"
                    aria-invalid={!!passwordError}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-500 transition-colors p-1"
                    aria-label={t('login.togglePassword')}
                  >
                    {showPwd ? (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
                        <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    ) : (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    )}
                  </button>
                </div>
                {passwordError && (
                  <p className="mt-1.5 text-xs text-red-600" role="alert">{passwordError}</p>
                )}
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-full text-white text-sm font-semibold
                           transition-all duration-150
                           disabled:opacity-60 disabled:cursor-not-allowed
                           hover:opacity-90 hover:-translate-y-px active:translate-y-0"
                style={{
                  background: 'linear-gradient(135deg,#6c63ff,#8b85ff)',
                  boxShadow: '0 6px 22px rgba(108,99,255,0.35)',
                }}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="white" strokeWidth="3"/>
                      <path className="opacity-75" fill="white" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
                    </svg>
                    {t('login.signingIn')}
                  </span>
                ) : t('login.signIn')}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400 leading-relaxed">
              {t('login.noAccess1')}<br />{t('login.noAccess2')}
            </p>
          </div>

        </div>
      </div>
    </>
  );
};

export default LoginPage;