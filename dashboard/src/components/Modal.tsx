import React, { FormEvent, useEffect } from 'react';
import { useTranslation } from '../i18n/LanguageProvider';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit?: () => void;
  children: React.ReactNode;
  loading?: boolean;
  hideFooter?: boolean;
  submitLabel?: string;
}

const Modal = ({ open, title, onClose, onSubmit, children, loading, hideFooter, submitLabel }: ModalProps) => {
  const { t } = useTranslation();
  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl shadow-indigo-100
                      flex flex-col max-h-[90vh]"
           style={{ animation: 'modalIn 0.2s cubic-bezier(.22,.68,0,1.2) both' }}>
        <style>{`
          @keyframes modalIn {
            from { opacity:0; transform:translateY(16px) scale(0.97); }
            to   { opacity:1; transform:translateY(0) scale(1); }
          }
        `}</style>

        {/* Header — fixed */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 flex-shrink-0">
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          <button onClick={onClose}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Body — scrollable */}
        {hideFooter ? (
          <>
            <div className="px-6 py-5 overflow-y-auto flex-1">
              {children}
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex-shrink-0 flex justify-end">
              <button onClick={onClose}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium
                                 text-slate-600 hover:bg-slate-50 transition-colors">
                {t('common.close')}
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit?.(); }}
                className="flex flex-col flex-1 min-h-0">
            <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">{children}</div>
            <div className="flex gap-3 px-6 py-4 border-t border-slate-100 flex-shrink-0">
              <button type="submit" disabled={loading}
                      className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white
                                 transition-all disabled:opacity-60 disabled:cursor-not-allowed
                                 hover:opacity-90 active:scale-[0.98]"
                      style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
                {loading
                  ? <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="white" strokeWidth="3"/>
                        <path className="opacity-75" fill="white" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
                      </svg>
                      {t('common.saving')}
                    </span>
                  : (submitLabel ?? t('common.save'))}
              </button>
              <button type="button" onClick={onClose}
                      className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium
                                 text-slate-600 hover:bg-slate-50 transition-colors">
                {t('common.cancel')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default Modal;