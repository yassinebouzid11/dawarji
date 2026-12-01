import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useNotifications, type Notification } from '../contexts/NotificationsContext';
import { useTranslation } from '../i18n/LanguageProvider';

type TFn = (key: string, vars?: Record<string, string | number>) => string;

const typeMeta: Record<string, { dot: string }> = {
  COMMANDE_STATUS  : { dot: 'bg-blue-500'   },
  COMMANDE_ASSIGNED: { dot: 'bg-blue-500'   },
  COMMANDE_DELETED : { dot: 'bg-red-500'    },
  VENTE_CREATED    : { dot: 'bg-violet-500' },
  VENTE_UPDATED    : { dot: 'bg-violet-500' },
  VENTE_DELETED    : { dot: 'bg-red-500'    },
  DEPENSE_CREATED  : { dot: 'bg-amber-500'  },
  DEPENSE_UPDATED  : { dot: 'bg-amber-500'  },
  DEPENSE_DELETED  : { dot: 'bg-red-500'    },
};

const routeFor = (n: Notification) =>
  n.entity === 'Commande' ? '/commandes'
  : n.entity === 'Vente'  ? '/ventes'
  : n.entity === 'Depense'? '/depenses'
  : null;

const timeAgo = (iso: string, t: TFn) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60)    return t('notifBell.timeJustNow');
  if (s < 3600)  return t('notifBell.timeMinutes', { count: Math.floor(s / 60) });
  if (s < 86400) return t('notifBell.timeHours', { count: Math.floor(s / 3600) });
  return t('notifBell.timeDays', { count: Math.floor(s / 86400) });
};

const NotificationBell = () => {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Anchor the portal panel under the bell, opening rightward, clamped on-screen.
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const PANEL_W = 320; // w-80
    const r = btnRef.current.getBoundingClientRect();
    let left = r.left;
    left = Math.min(left, window.innerWidth - PANEL_W - 8);
    left = Math.max(8, left);
    setPos({ top: r.bottom + 8, left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onScrollOrResize = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  const onItemClick = (n: Notification) => {
    if (!n.read) markRead(n.id);
    const r = routeFor(n);
    if (r) { setOpen(false); navigate(r); }
  };

  return (
    <>
      <button
        ref={btnRef}
        onClick={() => setOpen(o => !o)}
        className="relative p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
        aria-label={t('notifBell.title')}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full
                           bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && createPortal(
        <div
          ref={panelRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 1000 }}
          className="w-80 max-w-[calc(100vw-1rem)] rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-bold text-slate-800">
              {t('notifBell.title')} {unreadCount > 0 && <span className="text-slate-400 font-normal">{t('notifBell.newCount', { count: unreadCount })}</span>}
            </p>
            {unreadCount > 0 && (
              <button onClick={markAllRead}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                {t('notifBell.markAllRead')}
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-400">{t('notifBell.empty')}</p>
            ) : notifications.map(n => {
              const meta = typeMeta[n.type] ?? { dot: 'bg-slate-400' };
              return (
                <button key={n.id} onClick={() => onItemClick(n)}
                        className={`w-full text-left flex gap-3 px-4 py-3 border-b border-slate-50
                                    hover:bg-slate-50 transition-colors ${n.read ? '' : 'bg-indigo-50/40'}`}>
                  <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${n.read ? 'bg-transparent' : meta.dot}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800 truncate">{n.title}</p>
                    {n.body && <p className="text-xs text-slate-500 truncate">{n.body}</p>}
                    <p className="text-[10px] text-slate-400 mt-0.5">{timeAgo(n.createdAt, t)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};

export default NotificationBell;
