import { useEffect, useState } from 'react';
import { getForecast } from '../services/api';
import { useTranslation } from '../i18n/LanguageProvider';

// ── Types ───────────────────────────────────────────────────────────────────
type Forecast = {
  produitId: number;
  productName: string;
  available: number;
  unitPrice: number;
  soldLast30: number;
  soldLast90: number;
  weeklySeries: number[];
  avgDailyDemand: number;
  predicted7d: number;
  predicted30d: number;
  daysUntilStockout: number | null;
  reorderQuantity: number;
  trend: 'up' | 'down' | 'stable';
  confidence: 'low' | 'medium' | 'high';
  reason: string;
};

// ── Small UI bits ─────────────────────────────────────────────────────────────
const TrendBadge = ({ trend }: { trend: Forecast['trend'] }) => {
  const { t } = useTranslation();
  const map = {
    up    : { cls: 'bg-emerald-100 text-emerald-700', label: t('forecast.trendUp') },
    down  : { cls: 'bg-red-100 text-red-600',         label: t('forecast.trendDown') },
    stable: { cls: 'bg-slate-100 text-slate-500',     label: t('forecast.trendStable') },
  }[trend];
  return <span className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${map.cls}`}>{map.label}</span>;
};

const ConfidenceDot = ({ c }: { c: Forecast['confidence'] }) => {
  const { t } = useTranslation();
  const color = { high: '#10b981', medium: '#f59e0b', low: '#94a3b8' }[c];
  const label = { high: t('forecast.confHigh'), medium: t('forecast.confMedium'), low: t('forecast.confLow') }[c];
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400" title={label}>
      <span className="w-2 h-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
};

// Tiny inline sparkline for the 12-week series.
const Sparkline = ({ data }: { data: number[] }) => {
  const w = 96, h = 28, max = Math.max(1, ...data);
  const step = data.length > 1 ? w / (data.length - 1) : w;
  const pts = data.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`).join(' ');
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline points={pts} fill="none" stroke="#6c63ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

// Stockout urgency → colour for the days figure.
const stockoutTone = (d: number | null) => {
  if (d === null) return 'text-slate-300';
  if (d <= 3)  return 'text-red-600';
  if (d <= 7)  return 'text-amber-600';
  if (d <= 14) return 'text-yellow-600';
  return 'text-emerald-600';
};

// ── Page ──────────────────────────────────────────────────────────────────────
const ForecastPage = () => {
  const { t } = useTranslation();
  const [data, setData]       = useState<Forecast[]>([]);
  const [generatedAt, setGen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);

  const load = async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const res = await getForecast(refresh);
      setData(res.data.products || []);
      setGen(res.data.generatedAt || null);
      setNotConfigured(false);
    } catch (err: any) {
      if (err?.response?.status === 503) setNotConfigured(true);
      else setError(err?.response?.data?.message || t('forecast.failed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(false); }, []);

  const atRisk = data.filter(d => d.daysUntilStockout !== null && d.daysUntilStockout <= 7).length;
  const toReorder = data.filter(d => d.reorderQuantity > 0).length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-800">{t('forecast.title')}</h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                  style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)' }}>AI</span>
          </div>
          <p className="text-sm text-slate-400 mt-0.5">
            {t('forecast.subtitle')}
            {generatedAt && <> · {t('forecast.updated', { date: new Date(generatedAt).toLocaleString('en-GB') })}</>}
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing || loading}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
                     hover:opacity-90 active:scale-[0.98] transition-all self-start sm:self-auto disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg,#6c63ff,#8b85ff)', boxShadow: '0 4px 14px rgba(108,99,255,0.3)' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
               className={refreshing ? 'animate-spin' : ''}>
            <path d="M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0114.85-3.36L23 10 M1 14l4.64 4.36A9 9 0 0020.49 15"/>
          </svg>
          {refreshing ? t('forecast.analyzing') : t('forecast.regenerate')}
        </button>
      </div>

      {/* ── Not configured ── */}
      {notConfigured && (
        <div className="mb-5 px-5 py-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-sm font-semibold text-amber-800">{t('forecast.notCfgTitle')}</p>
          <p className="text-sm text-amber-700 mt-1">
            {t('forecast.notCfg1')}<code className="font-mono">GEMINI_API_KEY</code>{t('forecast.notCfg2')}<code className="font-mono">.env</code>{t('forecast.notCfg3')}<span className="underline">aistudio.google.com/apikey</span>{t('forecast.notCfg4')}
          </p>
        </div>
      )}

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      {/* ── Summary strip ── */}
      {!loading && !notConfigured && data.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
          <div className="px-4 py-3 rounded-xl bg-white border border-slate-100 shadow-sm">
            <p className="text-xs text-slate-400">{t('forecast.productsTracked')}</p>
            <p className="text-2xl font-bold text-slate-800">{data.length}</p>
          </div>
          <div className="px-4 py-3 rounded-xl bg-white border border-slate-100 shadow-sm">
            <p className="text-xs text-slate-400">{t('forecast.stockout7')}</p>
            <p className="text-2xl font-bold text-red-600">{atRisk}</p>
          </div>
          <div className="px-4 py-3 rounded-xl bg-white border border-slate-100 shadow-sm">
            <p className="text-xs text-slate-400">{t('forecast.needRestock')}</p>
            <p className="text-2xl font-bold text-amber-600">{toReorder}</p>
          </div>
        </div>
      )}

      {/* ── Loading ── */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round" className="animate-spin mb-3">
            <path d="M21 12a9 9 0 11-6.219-8.56"/>
          </svg>
          <p className="text-sm">{t('forecast.analyzingHistory')}</p>
        </div>
      )}

      {/* ── Empty ── */}
      {!loading && !notConfigured && data.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-sm font-medium text-slate-500">{t('forecast.emptyTitle')}</p>
          <p className="text-sm text-slate-400 mt-1">{t('forecast.emptyBody')}</p>
        </div>
      )}

      {/* ── Forecast cards ── */}
      {!loading && data.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {data.map(f => (
            <div key={f.produitId}
                 className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 flex flex-col gap-3">

              {/* Top row */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">{f.productName}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t('forecast.inStock', { count: f.available, price: f.unitPrice.toFixed(3) })}
                  </p>
                </div>
                <TrendBadge trend={f.trend} />
              </div>

              {/* Reason */}
              {f.reason && (
                <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-indigo-50/60 border border-indigo-100">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6c63ff" strokeWidth="2"
                       strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                    <path d="M12 2a7 7 0 00-4 12.7V17a1 1 0 001 1h6a1 1 0 001-1v-2.3A7 7 0 0012 2z M9 21h6"/>
                  </svg>
                  <p className="text-[13px] text-slate-600 leading-snug">{f.reason}</p>
                </div>
              )}

              {/* Stats grid */}
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center px-2 py-2 rounded-lg bg-slate-50">
                  <p className={`text-lg font-bold ${stockoutTone(f.daysUntilStockout)}`}>
                    {f.daysUntilStockout === null ? '—' : `${f.daysUntilStockout}d`}
                  </p>
                  <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{t('forecast.toStockout')}</p>
                </div>
                <div className="text-center px-2 py-2 rounded-lg bg-slate-50">
                  <p className="text-lg font-bold text-slate-700">{f.predicted7d}</p>
                  <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{t('forecast.next7')}</p>
                </div>
                <div className="text-center px-2 py-2 rounded-lg bg-slate-50">
                  <p className="text-lg font-bold text-slate-700">{f.predicted30d}</p>
                  <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{t('forecast.next30')}</p>
                </div>
              </div>

              {/* Footer: reorder + sparkline */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  {f.reorderQuantity > 0 ? (
                    <p className="text-sm">
                      <span className="text-slate-400">{t('forecast.reorder')}&nbsp;</span>
                      <span className="font-bold text-amber-600">{t('forecast.units', { count: f.reorderQuantity })}</span>
                    </p>
                  ) : (
                    <p className="text-sm text-emerald-600 font-medium">{t('forecast.stockSufficient')}</p>
                  )}
                  <div className="mt-1"><ConfidenceDot c={f.confidence} /></div>
                </div>
                <div className="text-right">
                  <Sparkline data={f.weeklySeries} />
                  <p className="text-[10px] text-slate-400 mt-0.5">{t('forecast.salesWeeks')}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ForecastPage;
