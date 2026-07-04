import { useTranslation } from '../i18n/LanguageProvider';

interface PaginationProps {
  page: number;
  pages: number;
  total: number;
  limit: number;
  onChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  limitOptions?: number[];
}

const Pagination = ({
  page, pages, total, limit, onChange, onLimitChange,
  limitOptions = [10, 20, 50, 100],
}: PaginationProps) => {
  const { t } = useTranslation();
  const getPages = (): (number | '...')[] => {
    if (pages <= 5) return Array.from({ length: Math.max(pages, 1) }, (_, i) => i + 1);
    if (page <= 3)           return [1, 2, 3, 4, '...', pages];
    if (page >= pages - 2)   return [1, '...', pages-3, pages-2, pages-1, pages];
    return [1, '...', page-1, page, page+1, '...', pages];
  };

  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to   = Math.min(page * limit, total);
  const btn  = 'w-8 h-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors';

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">

      {/* Left: count + per-page */}
      <div className="flex items-center gap-3 text-sm text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="text-xs">{t('pagination.eachPage')}</span>
          <select
            value={limit}
            onChange={e => { onLimitChange(Number(e.target.value)); onChange(1); }}
            className="text-xs font-medium text-slate-600 border border-slate-200 rounded-lg px-2 py-1.5
            bg-white outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
            >
            {limitOptions.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <span>{t('pagination.foundResults', { count: total })}</span>
      </div>

      {/* Right: page buttons */}
      <div className="flex items-center gap-1">
        <button onClick={() => onChange(page - 1)} disabled={page === 1}
                className={`${btn} text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>

        {getPages().map((p, i) =>
          p === '...'
            ? <span key={`e${i}`} className="w-8 text-center text-slate-400 text-sm">…</span>
            : <button
                key={p}
                onClick={() => onChange(p as number)}
                className={`${btn} ${p === page ? 'text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}
                style={p === page ? { background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' } : {}}
              >
                {p}
              </button>
        )}

        <button onClick={() => onChange(page + 1)} disabled={page >= pages || pages === 0}
                className={`${btn} text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </button>
      </div>

    </div>
  );
};

export default Pagination;
