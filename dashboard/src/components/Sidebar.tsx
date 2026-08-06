import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useEffect, useState } from 'react';
import * as api from '../services/api';
import NotificationBell from './NotificationBell';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from '../i18n/LanguageProvider';

const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
       stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const icons: Record<string, string> = {
  dashboard : 'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z M9 22V12h6v10',
  companies : 'M3 21h18 M9 8h1m5 0h1M9 12h1m5 0h1M9 16h1m5 0h1 M5 21V5a2 2 0 012-2h10a2 2 0 012 2v16',
  users     : 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2 M9 7a4 4 0 100 8 4 4 0 000-8z M23 21v-2a4 4 0 00-3-3.87 M16 3.13a4 4 0 010 7.75',
  clients   : 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2 M12 3a4 4 0 100 8 4 4 0 000-8z',
  commandes : 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2 M9 5a2 2 0 002 2h2a2 2 0 002-2 M9 5a2 2 0 012-2h2a2 2 0 012 2',
  produits  : 'M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z',
  depenses  : 'M12 1v22 M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6',
  ventes    : 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z',
  audit     : 'M9 11l3 3L22 4 M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
  daily     : 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z M9 16l2 2 4-4',
  subs      : 'M3 5h18v14H3z M3 9h18 M7 14h4',
  credit    : 'M12 1v22 M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6',
  forecast  : 'M3 3v18h18 M7 15l3-4 3 3 5-7 M18 7h2v2',
  logout    : 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4 M16 17l5-5-5-5 M21 12H9',
};

const roleClassName: Record<string, string> = {
  SUPER_ADMIN     : 'bg-violet-100 text-violet-700',
  COMPANY_MANAGER : 'bg-blue-100   text-blue-700',
  REPARTITEUR     : 'bg-amber-100  text-amber-700',
  TRANSPORTEUR    : 'bg-green-100  text-green-700',
};

// `groupKey` maps to nav.groups.* and `key` maps to nav.* in the locale files.
const navGroups = [
  {
    groupKey: 'general',
    items: [
      { path: '/dashboard',     key: 'dashboard', roles: ['SUPER_ADMIN','COMPANY_MANAGER'] },
      { path: '/companies',     key: 'companies', roles: ['SUPER_ADMIN'] },
      { path: '/subscriptions', key: 'subs',      roles: ['SUPER_ADMIN'] },
    ],
  },
  {
    groupKey: 'management',
    items: [
      { path: '/users',     key: 'users',     roles: ['SUPER_ADMIN','COMPANY_MANAGER','REPARTITEUR'] },
      { path: '/clients',   key: 'clients',   roles: ['COMPANY_MANAGER','REPARTITEUR'] },
      { path: '/credit',    key: 'credit',    roles: ['COMPANY_MANAGER','REPARTITEUR'] },
      { path: '/commandes', key: 'commandes', roles: ['COMPANY_MANAGER','REPARTITEUR'] },
      { path: '/produits',  key: 'produits',  roles: ['COMPANY_MANAGER','REPARTITEUR'] },
      { path: '/forecast',  key: 'forecast',  roles: ['COMPANY_MANAGER'] },
      { path: '/depenses',  key: 'depenses',  roles: ['COMPANY_MANAGER','REPARTITEUR'] },
      { path: '/ventes',    key: 'ventes',    roles: ['COMPANY_MANAGER','REPARTITEUR'] },
    ],
  },
  {
    groupKey: 'reports',
    items: [
      { path: '/daily-summary', key: 'daily', roles: ['COMPANY_MANAGER','REPARTITEUR'] },
    ],
  },
  {
    groupKey: 'system',
    items: [
      { path: '/audit', key: 'audit', roles: ['SUPER_ADMIN','COMPANY_MANAGER'] },
    ],
  },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const SidebarContent = ({ onClose }: { onClose: () => void }) => {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const [companyName, setCompanyName] = useState<string | null>(null);

  useEffect(() => {
    if (user?.companyId) {
      api.getCompanyById(user.companyId)
        .then(res => setCompanyName(res.data.company.name))
        .catch(() => {});
    }
  }, [user?.companyId]);

  if (!user) return null;

  const roleLabel = t(`roles.${user.role}`);
  const roleClass = roleClassName[user.role] ?? 'bg-slate-100 text-slate-600';
  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');
  const initials = user.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

  const handleNavClick = () => {
    // close drawer on mobile after navigation
    onClose();
  };

  return (
    <div className="flex flex-col h-full">

      {/* Brand */}
      <div className="flex items-center gap-2.5 px-5 py-[18px] border-b border-slate-100 flex-shrink-0">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
             style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white"
               strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="3" width="15" height="13" rx="2"/>
            <path d="M16 8h4l3 5v3h-7V8z"/>
            <circle cx="5.5" cy="18.5" r="2.5"/>
            <circle cx="18.5" cy="18.5" r="2.5"/>
          </svg>
        </div>
        <span className="text-base font-bold text-slate-800 tracking-tight">Dawarji</span>

        {/* Notification bell — desktop only (mobile uses the top header) */}
        <div className="ml-auto hidden md:block">
          <NotificationBell />
        </div>

        {/* Close button — mobile only */}
        <button onClick={onClose}
                className="ml-auto md:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {navGroups.map(group => {
          const visible = group.items.filter(i => i.roles.includes(user.role));
          if (!visible.length) return null;
          return (
            <div key={group.groupKey}>
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                {t(`nav.groups.${group.groupKey}`)}
              </p>
              <div className="space-y-0.5">
                {visible.map(item => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={handleNavClick}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150
                      ${isActive(item.path)
                        ? 'text-white shadow-md'
                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                      }`}
                    style={isActive(item.path)
                      ? { background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.28)' }
                      : {}}
                  >
                    <span className={isActive(item.path) ? 'text-white' : 'text-slate-400'}>
                      <Icon d={icons[item.key]} />
                    </span>
                    {t(`nav.${item.key}`)}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="px-3 py-4 border-t border-slate-100 space-y-3 flex-shrink-0">
        <Link to="/profile" onClick={handleNavClick}
              title={t('common.openSettings')}
              className="group flex items-center gap-3 px-2 py-1.5 -mx-0 rounded-xl hover:bg-slate-50 transition-colors">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
               style={{ background: 'linear-gradient(135deg,#6c63ff,#a78bfa)' }}>
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800 truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate">{companyName ?? user.email}</p>
          </div>
          {/* Cue that the row opens the profile/settings page. */}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
               className="text-slate-400 group-hover:text-indigo-500 transition-colors flex-shrink-0"
               aria-hidden="true">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/>
          </svg>
        </Link>
        <div className="px-2 flex items-center justify-between gap-2">
          <span className={`inline-block text-[10px] font-semibold px-2.5 py-1 rounded-full ${roleClass}`}>
            {roleLabel}
          </span>
          <LanguageSwitcher />
        </div>
        <button
          onClick={() => { logout(); onClose(); }}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium
                     text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors duration-150"
        >
          <span className="text-slate-400">
            <Icon d={icons.logout} />
          </span>
          {t('common.logout')}
        </button>
      </div>
    </div>
  );
};

const Sidebar = ({ open, onClose }: SidebarProps) => {
  // Lock body scroll when drawer is open on mobile
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <>
      {/* ── Desktop sidebar (always visible ≥ md) ── */}
      <aside className="hidden md:flex flex-col w-60 min-h-screen bg-white border-r border-slate-100 shadow-sm flex-shrink-0 sticky top-0 h-screen overflow-y-auto">
        <SidebarContent onClose={onClose} />
      </aside>

      {/* ── Mobile: backdrop ── */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/40 backdrop-blur-sm transition-opacity duration-300 md:hidden
          ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
      />

      {/* ── Mobile: drawer ── */}
      <aside
        className={`fixed top-0 left-0 z-40 h-full w-72 bg-white shadow-2xl flex flex-col
                    transition-transform duration-300 ease-in-out md:hidden
                    ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <SidebarContent onClose={onClose} />
      </aside>
    </>
  );
};

export default Sidebar;