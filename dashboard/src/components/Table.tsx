import React from 'react';
import { useTranslation } from '../i18n/LanguageProvider';

export interface Column<T> {
  key: string;
  label: string;
  mobileLabel?: string;   // shown in card view; falls back to label
  hiddenOnMobile?: boolean; // skip this column in card view
  render?: (item: T) => React.ReactNode;
}

interface TableProps<T> {
  data: T[];
  columns: Column<T>[];
  onEdit?: (item: T) => void;
  onDelete?: (id: any) => void;
  onDetails?: (item: T) => void;
  onRestock?: (item: T) => void;
  loading?: boolean;
}

const getNestedValue = (obj: any, path: string) =>
  path.split('.').reduce((cur, key) => cur?.[key], obj);

// ── Skeleton ──────────────────────────────────────────────────────────────────
const SkeletonRow = ({ cols }: { cols: number }) => (
  <tr className="border-b border-slate-100">
    {Array.from({ length: cols }).map((_, i) => (
      <td key={i} className="px-5 py-4">
        <div className="h-4 rounded-lg bg-slate-100 animate-pulse"
             style={{ width: `${60 + (i * 17) % 40}%` }} />
      </td>
    ))}
    <td className="px-5 py-4">
      <div className="flex gap-2">
        <div className="h-7 w-14 rounded-lg bg-slate-100 animate-pulse" />
        <div className="h-7 w-14 rounded-lg bg-slate-100 animate-pulse" />
      </div>
    </td>
  </tr>
);

const SkeletonCard = () => (
  <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3 shadow-sm">
    <div className="flex justify-between items-start">
      <div className="h-4 w-32 rounded-lg bg-slate-100 animate-pulse" />
      <div className="h-4 w-16 rounded-lg bg-slate-100 animate-pulse" />
    </div>
    <div className="h-3 w-48 rounded-lg bg-slate-100 animate-pulse" />
    <div className="h-3 w-40 rounded-lg bg-slate-100 animate-pulse" />
    <div className="flex gap-2 pt-1">
      <div className="h-7 w-14 rounded-lg bg-slate-100 animate-pulse" />
      <div className="h-7 w-14 rounded-lg bg-slate-100 animate-pulse" />
    </div>
  </div>
);

// ── Action buttons (shared) ───────────────────────────────────────────────────
const Actions = <T extends { id: any }>({
  item, onDetails, onEdit, onRestock, onDelete,
}: {
  item: T;
  onDetails?: (item: T) => void;
  onEdit?: (item: T) => void;
  onRestock?: (item: T) => void;
  onDelete?: (id: any) => void;
}) => {
  const { t } = useTranslation();
  return (
  <div className="flex items-center gap-2">
    {onDetails && (
      <button onClick={() => onDetails(item)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                         bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
        </svg>
        {t('common.view')}
      </button>
    )}
    {onRestock && (
      <button onClick={() => onRestock(item)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                         bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        {t('common.restock')}
      </button>
    )}
    {onEdit && (
      <button onClick={() => onEdit(item)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                         bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
          <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
        </svg>
        {t('common.edit')}
      </button>
    )}
    {onDelete && (
      <button onClick={() => onDelete(item.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                         bg-red-50 text-red-500 hover:bg-red-100 transition-colors">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
          <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
        </svg>
        {t('common.delete')}
      </button>
    )}
  </div>
  );
};

// ── Empty state ───────────────────────────────────────────────────────────────
const EmptyState = () => {
  const { t } = useTranslation();
  return (
  <div className="flex flex-col items-center gap-3 py-16">
    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#94a3b8"
           strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
      </svg>
    </div>
    <p className="text-sm font-medium text-slate-400">{t('common.noResults')}</p>
  </div>
  );
};

// ── Table ─────────────────────────────────────────────────────────────────────
const Table = <T extends { id: any }>({
  data, columns, onEdit, onDelete, onDetails, onRestock, loading,
}: TableProps<T>) => {
  const { t } = useTranslation();
  const hasActions = !!(onDetails || onEdit || onRestock || onDelete);
  const visibleCols = columns.filter(c => !c.hiddenOnMobile);

  return (
    <>
      {/* ── Desktop: classic table (hidden on mobile) ── */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70">
              {columns.map(col => (
                <th key={col.key}
                    className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {col.label}
                </th>
              ))}
              {hasActions && (
                <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('common.actions')}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <SkeletonRow key={i} cols={columns.length} />
                ))
              : data.length === 0
              ? (
                <tr>
                  <td colSpan={columns.length + (hasActions ? 1 : 0)}>
                    <EmptyState />
                  </td>
                </tr>
              )
              : data.map((item, idx) => (
                <tr key={item.id}
                    className={`border-b border-slate-50 hover:bg-indigo-50/30 transition-colors duration-100
                      ${idx === data.length - 1 ? 'border-none' : ''}`}>
                  {columns.map(col => (
                    <td key={col.key} className="px-5 py-4 text-sm text-slate-700">
                      {col.render
                        ? col.render(item)
                        : <span>{String(getNestedValue(item, col.key) ?? '—')}</span>}
                    </td>
                  ))}
                  {hasActions && (
                    <td className="px-5 py-4">
                      <div className="flex justify-end">
                        <Actions item={item} onDetails={onDetails} onEdit={onEdit} onRestock={onRestock} onDelete={onDelete} />
                      </div>
                    </td>
                  )}
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>

      {/* ── Mobile: card list (hidden on desktop) ── */}
      <div className="md:hidden space-y-3">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          : data.length === 0
          ? <div className="bg-white rounded-2xl border border-slate-100 shadow-sm"><EmptyState /></div>
          : data.map(item => (
            <div key={item.id}
                 className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
              {/* Render the first column as the card "title" row */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  {visibleCols[0]?.render
                    ? visibleCols[0].render(item)
                    : <p className="font-semibold text-slate-800 text-sm truncate">
                        {String(getNestedValue(item, visibleCols[0]?.key ?? '') ?? '—')}
                      </p>
                  }
                </div>
              </div>

              {/* Remaining columns as label: value rows */}
              {visibleCols.slice(1).map(col => {
                const value = col.render
                  ? col.render(item)
                  : <span className="text-slate-700 text-sm">
                      {String(getNestedValue(item, col.key) ?? '—')}
                    </span>;
                return (
                  <div key={col.key} className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-400 flex-shrink-0">
                      {col.mobileLabel ?? col.label}
                    </span>
                    <div className="text-right">{value}</div>
                  </div>
                );
              })}

              {/* Actions */}
              {hasActions && (
                <div className="pt-2 border-t border-slate-50">
                  <Actions item={item} onDetails={onDetails} onEdit={onEdit} onDelete={onDelete} />
                </div>
              )}
            </div>
          ))
        }
      </div>
    </>
  );
};

export default Table;