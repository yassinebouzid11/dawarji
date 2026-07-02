import { getDashboard } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../contexts/AuthContext';
import { useState } from 'react';
import { useTranslation } from '../i18n/LanguageProvider';

// ── Tiny SVG icon helper ──────────────────────────────────────────────────────
const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
       stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

// ── Sparkline ────────────────────────────────────────────────────────────────
const Sparkline = ({ values, color }: { values: number[]; color: string }) => {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const W = 80; const H = 32;
  const pts = values.map((v, i) =>
    `${(i / (values.length - 1)) * W},${H - ((v - min) / range) * H}`
  ).join(' ');
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

// ── Top Products horizontal bar chart ────────────────────────────────────────
const TopProductsChart = ({ data }: { data: { name: string; quantity: number }[] }) => {
  const { t } = useTranslation();
  if (!data.length) return (
    <div className="h-40 flex flex-col items-center justify-center gap-2 text-slate-300">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
      </svg>
      <span className="text-sm">{t('dashboard.noProductData')}</span>
    </div>
  );
  const max = Math.max(...data.map(d => d.quantity), 1);
  const colors = ['#6c63ff', '#8b5cf6', '#10b981', '#f59e0b', '#f43f5e', '#3b82f6', '#ec4899'];
  return (
    <div className="space-y-3">
      {data.map((item, i) => {
        const pct = (item.quantity / max) * 100;
        return (
          <div key={i} className="flex items-center gap-3">
            <span className="text-[10px] font-bold text-slate-400 w-5 flex-shrink-0 text-right">#{i + 1}</span>
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: colors[i % colors.length] }} />
            <span className="text-xs font-medium text-slate-700 truncate w-28 flex-shrink-0">{item.name}</span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all duration-500"
                   style={{ width: `${pct}%`, background: colors[i % colors.length], opacity: 0.85 }} />
            </div>
            <span className="text-xs font-semibold text-slate-700 w-10 text-right flex-shrink-0">
              {item.quantity.toLocaleString()}
            </span>
          </div>
        );
      })}
    </div>
  );
};

// ── Bar chart ─────────────────────────────────────────────────────────────────
const BarChart = ({ data, labelKey, valueKey, color = '#6c63ff' }:
  { data: any[]; labelKey: string; valueKey: string; color?: string }) => {
  const { t } = useTranslation();
  if (!data.length) return <div className="h-36 flex items-center justify-center text-slate-300 text-sm">{t('dashboard.noData')}</div>;
  const max = Math.max(...data.map(d => d[valueKey]), 1);
  const n = data.length;
  const barW = Math.max(6, Math.floor(300 / n) - 3);
  const totalW = n * (barW + 4);
  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${totalW} 120`} className="w-full" style={{ minWidth: Math.min(totalW, 200) }}>
        {data.map((d, i) => {
          const bh = Math.max(2, (d[valueKey] / max) * 90);
          return (
            <g key={i}>
              <rect x={i * (barW + 4)} y={100 - bh} width={barW} height={bh} rx="3" fill={color} opacity="0.82" />
              <text x={i * (barW + 4) + barW / 2} y={115} textAnchor="middle" fontSize="7" fill="#94a3b8">
                {d[labelKey]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// ── Orders trend line chart (30 days) ────────────────────────────────────────
const OrdersTrendLine = ({ data }: { data: { day: string; orders: number }[] }) => {
  const { t } = useTranslation();
  if (!data.length) return <div className="h-36 flex items-center justify-center text-slate-300 text-sm">{t('dashboard.noData')}</div>;
  const max = Math.max(...data.map(d => d.orders), 1);
  const W = 300; const H = 90;
  const pts = data.map((d, i) => `${(i / (data.length - 1)) * W},${H - (d.orders / max) * H}`).join(' ');
  const areaPath = `M0,${H} ` + data.map((d, i) =>
    `L${(i / (data.length - 1)) * W},${H - (d.orders / max) * H}`
  ).join(' ') + ` L${W},${H} Z`;
  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full">
        {[0.25, 0.5, 0.75, 1].map(t => (
          <line key={t} x1="0" y1={H - t * H} x2={W} y2={H - t * H} stroke="#f1f5f9" strokeWidth="1" />
        ))}
        <path d={areaPath} fill="url(#ordersGrad)" opacity="0.18" />
        <defs>
          <linearGradient id="ordersGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6c63ff" />
            <stop offset="100%" stopColor="#6c63ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polyline points={pts} fill="none" stroke="#6c63ff" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" />
        {data.map((d, i) => i % 5 === 0 ? (
          <circle key={i} cx={(i / (data.length - 1)) * W} cy={H - (d.orders / max) * H}
                  r="3" fill="#6c63ff" stroke="white" strokeWidth="1.5" />
        ) : null)}
        {data.map((d, i) => i % 5 === 0 ? (
          <text key={i} x={(i / (data.length - 1)) * W} y={H + 13}
                textAnchor="middle" fontSize="7" fill="#94a3b8">{d.day}</text>
        ) : null)}
      </svg>
    </div>
  );
};

// ── Donut chart ───────────────────────────────────────────────────────────────
const DonutChart = ({ data }: { data: { label: string; value: number; color: string }[] }) => {
  const { t } = useTranslation();
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const R = 36; const cx = 44; const cy = 44;
  const circ = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg width="88" height="88" viewBox="0 0 88 88">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#f1f5f9" strokeWidth="12" />
        {data.map((d, i) => {
          const dash = (d.value / total) * circ;
          const el = (
            <circle key={i} cx={cx} cy={cy} r={R} fill="none" stroke={d.color}
                    strokeWidth="12" strokeDasharray={`${dash} ${circ - dash}`}
                    strokeDashoffset={-offset}
                    style={{ transform: 'rotate(-90deg)', transformOrigin: `${cx}px ${cy}px` }} />
          );
          offset += dash;
          return el;
        })}
        <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle"
              fontSize="13" fontWeight="700" fill="#1e293b">{total}</text>
        <text x={cx} y={cy + 13} textAnchor="middle" fontSize="7" fill="#94a3b8">{t('dashboard.users')}</text>
      </svg>
      <div className="space-y-1.5 flex-1">
        {data.map((d, i) => (
          <div key={i} className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: d.color }} />
              <span className="text-xs text-slate-500 capitalize">{d.label}</span>
            </div>
            <span className="text-xs font-semibold text-slate-700">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Status badge ──────────────────────────────────────────────────────────────
const StatusBadge = ({ status }: { status: string }) => {
  const { t } = useTranslation();
  const map: Record<string, string> = {
    pending     : 'bg-amber-50 text-amber-600 border-amber-200',
    in_progress : 'bg-blue-50 text-blue-600 border-blue-200',
    completed   : 'bg-emerald-50 text-emerald-600 border-emerald-200',
    cancelled   : 'bg-red-50 text-red-500 border-red-200',
  };
  return (
    <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${map[status] ?? 'bg-slate-50 text-slate-500 border-slate-200'}`}>
      {map[status] ? t(`common.orderStatus.${status}`) : status.replace('_', ' ')}
    </span>
  );
};

// ── KPI card ──────────────────────────────────────────────────────────────────
interface KpiProps {
  label: string; value: string | number; sub?: string; change?: number;
  icon: string; gradient: string; sparkValues?: number[]; sparkColor?: string;
}
const KpiCard = ({ label, value, sub, change, icon, gradient, sparkValues, sparkColor }: KpiProps) => (
  <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col gap-3">
    <div className="flex items-start justify-between">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-white"
           style={{ background: gradient }}>
        <Icon d={icon} size={15} />
      </div>
      {change !== undefined && (
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-0.5
          ${change >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
          {change >= 0 ? '▲' : '▼'} {Math.abs(change)}%
        </span>
      )}
    </div>
    <div>
      <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase mb-1">{label}</p>
      <p className="text-xl sm:text-2xl font-bold text-slate-800 leading-tight break-all">{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-1">{sub}</p>}
    </div>
    {sparkValues && sparkValues.length > 1 && (
      <Sparkline values={sparkValues} color={sparkColor ?? '#6c63ff'} />
    )}
  </div>
);

// ── Section card ──────────────────────────────────────────────────────────────
const Card = ({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) => (
  <div className={`bg-white rounded-2xl shadow-sm border border-slate-100 ${className}`}>
    <div className="px-5 pt-4 pb-3 border-b border-slate-50">
      <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
    </div>
    <div className="p-5">{children}</div>
  </div>
);

// ── Skeleton ──────────────────────────────────────────────────────────────────
const Sk = ({ cls = '' }: { cls?: string }) => (
  <div className={`bg-slate-100 animate-pulse rounded-xl ${cls}`} />
);
const DashSkeleton = () => (
  <div className="p-4 sm:p-6 lg:p-8 space-y-6">
    <div className="space-y-1"><Sk cls="h-6 w-44" /><Sk cls="h-4 w-32 mt-1" /></div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Array(4).fill(0).map((_, i) => <Sk key={i} cls="h-36" />)}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Sk cls="h-56 lg:col-span-2" /><Sk cls="h-56" />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Sk cls="h-48" /><Sk cls="h-48" />
    </div>
  </div>
);

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  n.toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' TND';

const RankBar = ({ items, nameKey, valueKey, format }: {
  items: any[]; nameKey: string; valueKey: string; format?: (v: number) => string;
}) => {
  const colors = ['#6c63ff','#8b5cf6','#10b981','#f59e0b','#f43f5e'];
  const max = items[0]?.[valueKey] || 1;
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-slate-400 w-4 flex-shrink-0">#{i + 1}</span>
              <span className="text-sm font-medium text-slate-700 truncate">{item[nameKey]}</span>
            </div>
            <span className="text-sm font-semibold text-slate-800 ml-3 flex-shrink-0 text-right">
              {format ? format(item[valueKey]) : item[valueKey]}
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500"
                 style={{ width: `${(item[valueKey] / max) * 100}%`, background: colors[i % colors.length] }} />
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Actions trend line (30 days) ─────────────────────────────────────────────
const ActionsTrendLine = ({ data }: { data: { day: string; actions: number }[] }) => {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState<{ idx: number; x: number; y: number } | null>(null);

  if (!data.length) return <div className="h-36 flex items-center justify-center text-slate-300 text-sm">{t('dashboard.noData')}</div>;

  const max       = Math.max(...data.map(d => d.actions), 1);
  const total     = data.reduce((s, d) => s + d.actions, 0);
  const avgPerDay = (total / data.length).toFixed(1);
  const peakIdx   = data.reduce((best, d, i) => d.actions > data[best].actions ? i : best, 0);
  const peak      = data[peakIdx];

  const W = 400; const H = 100; const YAXIS = 28;
  const xOf = (i: number) => YAXIS + (i / (data.length - 1)) * (W - YAXIS);
  const yOf = (v: number) => H - (v / max) * H;
  const pts  = data.map((d, i) => `${xOf(i)},${yOf(d.actions)}`).join(' ');
  const area = `M${YAXIS},${H} ` + data.map((d, i) => `L${xOf(i)},${yOf(d.actions)}`).join(' ') + ` L${W},${H} Z`;

  const h = hovered !== null ? data[hovered.idx] : null;
  const tooltipW = 72; const tooltipH = 30;
  const tooltipX = hovered ? Math.min(Math.max(xOf(hovered.idx) - tooltipW / 2, 0), W - tooltipW) : 0;
  const tooltipY = hovered ? Math.max(yOf(hovered.x) - tooltipH - 10, 2) : 0;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 -3 ${W} ${H + 20}`} className="w-full" style={{ cursor: 'crosshair' }}>
        <defs>
          <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6c63ff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#6c63ff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Y-axis labels + grid lines */}
        {[0, 0.5, 1].map(t => {
          const y     = H - t * H;
          const label = Math.round(t * max);
          return (
            <g key={t}>
              <line x1={YAXIS} y1={y} x2={W} y2={y} stroke="#f1f5f9" strokeWidth="1" />
              <text x={YAXIS - 4} y={y + 3} textAnchor="end" fontSize="7" fill="#cbd5e1">{label}</text>
            </g>
          );
        })}

        {/* Area + line */}
        <path d={area} fill="url(#actGrad)" />
        <polyline points={pts} fill="none" stroke="#6c63ff" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" />

        {/* Invisible hover hit areas — one per data point */}
        {data.map((d, i) => {
          const slotW = (W - YAXIS) / data.length;
          return (
            <rect key={i}
              x={xOf(i) - slotW / 2} y={0} width={slotW} height={H}
              fill="transparent"
              onMouseEnter={() => setHovered({ idx: i, x: d.actions, y: yOf(d.actions) })}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}

        {/* Regular dots + x-labels every 5 days */}
        {data.map((d, i) => i % 5 === 0 && i !== peakIdx ? (
          <g key={i} style={{ pointerEvents: 'none' }}>
            <circle cx={xOf(i)} cy={yOf(d.actions)} r="3" fill="#6c63ff" stroke="white" strokeWidth="1.5" />
            <text x={xOf(i)} y={H + 13} textAnchor="middle" fontSize="7" fill="#94a3b8">{d.day}</text>
          </g>
        ) : null)}

        {/* Peak day — highlighted */}
        <g style={{ pointerEvents: 'none' }}>
          <line x1={xOf(peakIdx)} y1={yOf(peak.actions)} x2={xOf(peakIdx)} y2={H}
                stroke="#f43f5e" strokeWidth="1" strokeDasharray="3 2" opacity="0.4" />
          <circle cx={xOf(peakIdx)} cy={yOf(peak.actions)} r="3" fill="#f43f5e" stroke="white" strokeWidth="1" />
          <rect x={xOf(peakIdx) - 14} y={yOf(peak.actions) - 18} width="28" height="13" rx="4" fill="#f43f5e" />
          <text x={xOf(peakIdx)} y={yOf(peak.actions) - 8}
                textAnchor="middle" fontSize="7.5" fontWeight="700" fill="white">{peak.actions}</text>
          <text x={xOf(peakIdx)} y={H + 13} textAnchor="middle" fontSize="7" fontWeight="600" fill="#f43f5e">{peak.day}</text>
        </g>

        {/* Hover tooltip */}
        {hovered && h && (
          <g style={{ pointerEvents: 'none' }}>
            {/* Vertical guide line */}
            <line x1={xOf(hovered.idx)} y1={0} x2={xOf(hovered.idx)} y2={H}
                  stroke="#6c63ff" strokeWidth="1" strokeDasharray="3 2" opacity="0.3" />
            {/* Dot on hovered point */}
            <circle cx={xOf(hovered.idx)} cy={yOf(h.actions)} r="4"
                    fill="white" stroke="#6c63ff" strokeWidth="2" />
            {/* Tooltip box */}
            <rect x={tooltipX} y={tooltipY} width={tooltipW} height={tooltipH}
                  rx="5" fill="#1e293b" opacity="0.9" />
            <text x={tooltipX + tooltipW / 2} y={tooltipY + 11}
                  textAnchor="middle" fontSize="7.5" fontWeight="600" fill="white">{h.day}</text>
            <text x={tooltipX + tooltipW / 2} y={tooltipY + 23}
                  textAnchor="middle" fontSize="9" fontWeight="700" fill="#a5b4fc">{h.actions} {t('dashboard.actionsUnit')}</text>
          </g>
        )}
      </svg>

      {/* Stats row */}
      <div className="flex items-center gap-6 mt-3 pt-3 border-t border-slate-50">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-rose-400 flex-shrink-0" />
          <span className="text-xs text-slate-500">{t('dashboard.peak')}: <span className="font-semibold text-slate-700">{peak.day} — {peak.actions} {t('dashboard.actionsUnit')}</span></span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-indigo-400 flex-shrink-0" />
          <span className="text-xs text-slate-500">{t('dashboard.total')}: <span className="font-semibold text-slate-700">{total}</span></span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-slate-300 flex-shrink-0" />
          <span className="text-xs text-slate-500">{t('dashboard.avgPerDay')}: <span className="font-semibold text-slate-700">{avgPerDay}</span></span>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// SUPER ADMIN DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
const SuperAdminDashboard = ({ data }: { data: any }) => {
  const { t } = useTranslation();
  const { kpis, actionsChart, roleBreakdown, topActiveCompanies } = data;

  const roleColors: Record<string, string> = {
    COMPANY_MANAGER : '#6c63ff',
    REPARTITEUR     : '#10b981',
    TRANSPORTEUR    : '#f59e0b',
    SUPER_ADMIN     : '#f43f5e',
  };

  const donutData = roleBreakdown.map((r: any) => ({
    label : t(`dashboard.rolePlural.${r.role}`),
    value : r.count,
    color : roleColors[r.role] ?? '#94a3b8',
  }));

  const companyColors = ['#6c63ff', '#10b981', '#f59e0b'];

  return (
    <div className="space-y-6">

      {/* ── Row 1: KPI cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard label={t('dashboard.kpiTotalCompanies')} value={kpis.totalCompanies}
          sub={t('dashboard.thisMonthSuffix', { count: kpis.newCompaniesThisMonth })}
          icon="M3 21h18 M9 8h1m5 0h1M9 12h1m5 0h1M9 16h1m5 0h1 M5 21V5a2 2 0 012-2h10a2 2 0 012 2v16"
          gradient="linear-gradient(135deg,#6c63ff,#8b85ff)" />

        <KpiCard label={t('dashboard.kpiActiveCompanies')} value={kpis.activeCompanies}
          sub={t('dashboard.activeLast30')}
          icon="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          gradient="linear-gradient(135deg,#10b981,#34d399)" />

        <KpiCard label={t('dashboard.kpiNewCompanies')} value={kpis.newCompaniesThisMonth}
          sub={t('dashboard.newUsersSuffix', { count: kpis.newUsersThisMonth })}
          icon="M12 5v14 M5 12l7-7 7 7"
          gradient="linear-gradient(135deg,#f59e0b,#fbbf24)" />

        <KpiCard label={t('dashboard.kpiTotalUsers')} value={kpis.totalUsers}
          sub={t('dashboard.thisMonthSuffix', { count: kpis.newUsersThisMonth })}
          icon="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2 M9 7a4 4 0 100 8 4 4 0 000-8z M23 21v-2a4 4 0 00-3-3.87 M16 3.13a4 4 0 010 7.75"
          gradient="linear-gradient(135deg,#8b5cf6,#a78bfa)" />

        <KpiCard label={t('dashboard.kpiInactiveCompanies')} value={kpis.inactiveCompanies}
          sub={t('dashboard.noActivity60')}
          icon="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z M12 9v4 M12 17h.01"
          gradient={kpis.inactiveCompanies > 0
            ? 'linear-gradient(135deg,#f43f5e,#fb7185)'
            : 'linear-gradient(135deg,#94a3b8,#cbd5e1)'} />
      </div>

      {/* ── Row 2: Actions trend + Role breakdown ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title={t('dashboard.cardPlatformActivity')} className="lg:col-span-2">
          <ActionsTrendLine data={actionsChart} />
        </Card>

        <Card title={t('dashboard.cardUsersByRole')}>
          {donutData.length === 0
            ? <p className="text-sm text-slate-300 text-center py-6">{t('dashboard.noData')}</p>
            : (
              <>
                <DonutChart data={donutData} />
                <div className="mt-4 space-y-2">
                  {donutData.map((r: any, i: number) => (
                    <div key={i} className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-slate-50">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: r.color }} />
                        <span className="text-xs text-slate-600">{r.label}</span>
                      </div>
                      <span className="text-xs font-bold text-slate-800">{r.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
        </Card>
      </div>

      {/* ── Row 3: Most active companies + Active users card ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        <Card title={t('dashboard.cardMostActiveCompanies')} className="lg:col-span-2">
          {(!topActiveCompanies || topActiveCompanies.length === 0)
            ? <p className="text-sm text-slate-300 text-center py-6">{t('dashboard.noActivityYet')}</p>
            : (
              <div className="space-y-4">
                {topActiveCompanies.map((c: any, i: number) => {
                  const max = topActiveCompanies[0]?.actionCount || 1;
                  const pct = (c.actionCount / max) * 100;
                  const initials = c.name.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();
                  const avatarCls = ['bg-indigo-100 text-indigo-600','bg-emerald-100 text-emerald-600','bg-amber-100 text-amber-600'];
                  return (
                    <div key={i} className="flex items-center gap-4">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${avatarCls[i % avatarCls.length]}`}>
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm font-medium text-slate-700 truncate">{c.name}</span>
                          <span className="text-sm font-bold text-slate-800 ml-3 flex-shrink-0">
                            {c.actionCount} <span className="text-xs font-normal text-slate-400">{t('dashboard.actionsUnit')}</span>
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500"
                               style={{ width: `${pct}%`, background: companyColors[i % companyColors.length] }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </Card>

        {/* Active users: week + today in one card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-slate-700">{t('dashboard.activeUsers')}</h2>

          <div className="flex-1 flex flex-col gap-3">
            {/* This week */}
            <div className="flex-1 rounded-xl bg-indigo-50 border border-indigo-100 p-4 flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                  </svg>
                </div>
                <span className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">{t('dashboard.thisWeek')}</span>
              </div>
              <p className="text-3xl font-bold text-indigo-700">{kpis.activeUsersWeek}</p>
              <p className="text-xs text-indigo-400 mt-1">{t('dashboard.uniqueWithActivity')}</p>
            </div>

            {/* Today */}
            <div className="flex-1 rounded-xl bg-emerald-50 border border-emerald-100 p-4 flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                  </svg>
                </div>
                <span className="text-xs font-semibold text-emerald-500 uppercase tracking-wider">{t('dashboard.today')}</span>
              </div>
              <p className="text-3xl font-bold text-emerald-700">{kpis.activeUsersToday}</p>
              <p className="text-xs text-emerald-400 mt-1">{t('dashboard.uniqueSoFar')}</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// COMPANY MANAGER DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
const ManagerDashboard = ({ data }: { data: any }) => {
  const { t } = useTranslation();
  const { kpis, topClients, topTransporteurs, monthlyChart, ordersByDay, recentCommandes, lowStockItems } = data;
  const avatarColors = [
    'bg-indigo-100 text-indigo-600','bg-violet-100 text-violet-600',
    'bg-pink-100 text-pink-600','bg-amber-100 text-amber-600','bg-emerald-100 text-emerald-600',
  ];
  return (
    <div className="space-y-6">
      {/* KPI row 1 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label={t('dashboard.kpiRevenue')} value={fmt(kpis.thisMonthRevenue)}
          sub={t('dashboard.lastMonthValue', { value: fmt(kpis.lastMonthRevenue) })} change={kpis.revenueChange}
          icon="M12 1v22 M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"
          gradient="linear-gradient(135deg,#10b981,#34d399)"
          sparkValues={monthlyChart.map((m: any) => m.revenue)} sparkColor="#10b981" />
        <KpiCard label={t('dashboard.kpiExpenses')} value={fmt(kpis.thisMonthExpenses)}
          sub={t('dashboard.lastMonthValue', { value: fmt(kpis.lastMonthExpenses) })} change={kpis.expensesChange}
          icon="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"
          gradient="linear-gradient(135deg,#f43f5e,#fb7185)"
          sparkValues={monthlyChart.map((m: any) => m.expenses)} sparkColor="#f43f5e" />
        <KpiCard label={t('dashboard.kpiActiveOrders')} value={kpis.activeOrders}
          sub={t('dashboard.ordersTodayDelivered', { today: kpis.ordersToday, month: kpis.ordersThisMonth })}
          icon="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2 M9 5a2 2 0 002 2h2a2 2 0 002-2 M9 5a2 2 0 012-2h2a2 2 0 012 2"
          gradient="linear-gradient(135deg,#f59e0b,#fbbf24)" />
        <KpiCard label={t('dashboard.kpiTotalClients')} value={kpis.totalClients}
          icon="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2 M12 3a4 4 0 100 8 4 4 0 000-8z"
          gradient="linear-gradient(135deg,#6c63ff,#8b85ff)" />
      </div>

      {/* KPI row 2 — team & alerts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: t('dashboard.statRepartiteurs'), value: kpis.repartiteurs, icon: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2 M9 7a4 4 0 100 8 4 4 0 000-8z', cls: 'bg-violet-50 text-violet-600' },
          { label: t('dashboard.statTransporteurs'), value: kpis.transporteurs, icon: 'M1 3h15v13H1z M16 8h4l3 5v3h-7V8z M5.5 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5z M18.5 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', cls: 'bg-blue-50 text-blue-600' },
          { label: t('dashboard.statNetThisMonth'), value: fmt(kpis.thisMonthRevenue - kpis.thisMonthExpenses), icon: 'M22 12h-4l-3 9L9 3l-3 9H2', cls: (kpis.thisMonthRevenue - kpis.thisMonthExpenses) >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500' },
          { label: t('dashboard.statLowStock'), value: kpis.lowStockCount, icon: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z M12 9v4 M12 17h.01', cls: kpis.lowStockCount > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600' },
        ].map((s, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${s.cls}`}>
              <Icon d={s.icon} size={15} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-800 break-all">{s.value}</p>
              <p className="text-xs text-slate-400">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title={t('dashboard.cardTopProducts')} className="lg:col-span-2">
          <TopProductsChart data={data.topProducts ?? []} />
        </Card>

        {/* Direct sales this month */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white flex-shrink-0"
                 style={{ background: 'linear-gradient(135deg,#8b5cf6,#a78bfa)' }}>
              <Icon d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" size={15} />
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">{t('dashboard.directSales')}</p>
              <p className="text-xs text-slate-400">{t('dashboard.thisMonth')}</p>
            </div>
          </div>
          <div>
            <p className="text-3xl font-bold text-slate-800">{kpis.thisMonthVentesCount ?? 0}</p>
            <p className="text-xs text-slate-400 mt-1">{t('dashboard.salesRecorded')}</p>
          </div>
          <div className="pt-3 border-t border-slate-50">
            <p className="text-sm font-semibold text-violet-600">{fmt(kpis.thisMonthVentesRevenue ?? 0)}</p>
            <p className="text-xs text-slate-400 mt-0.5">{t('dashboard.revenueFromSales')}</p>
          </div>
        </div>
      </div>

      {/* Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={t('dashboard.cardTopClients')}>
          {topClients.length === 0
            ? <p className="text-sm text-slate-300 text-center py-6">{t('dashboard.noDataYet')}</p>
            : <RankBar items={topClients} nameKey="name" valueKey="revenue" format={fmt} />}
        </Card>
        <Card title={t('dashboard.cardTopTransporteurs')}>
          {topTransporteurs.length === 0
            ? <p className="text-sm text-slate-300 text-center py-6">{t('dashboard.noDataYet')}</p>
            : (
              <div className="space-y-2">
                {topTransporteurs.map((tr: any, i: number) => {
                  const max = topTransporteurs[0]?.totalCount || 1;
                  const initials = tr.name.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();
                  return (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${avatarColors[i % avatarColors.length]}`}>
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-sm font-medium text-slate-700 truncate">{tr.name}</span>
                          <span className="text-xs font-semibold text-slate-600 ml-2 flex-shrink-0 text-right">
                            <span className="text-indigo-600">{tr.orderCount}</span>
                            <span className="text-slate-400 font-normal"> {t('dashboard.ordersUnit')}</span>
                            {tr.venteCount > 0 && (
                              <> · <span className="text-violet-600">{tr.venteCount}</span>
                              <span className="text-slate-400 font-normal"> {t('dashboard.ventesUnit')}</span></>
                            )}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-400"
                               style={{ width: `${(tr.totalCount / max) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </Card>
      </div>

      {/* Recent orders + Low stock */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title={t('dashboard.cardRecentOrders')} className="lg:col-span-2">
          {recentCommandes.length === 0
            ? <p className="text-sm text-slate-300 text-center py-6">{t('dashboard.noOrdersYet')}</p>
            : (
              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-sm min-w-[480px]">
                  <thead>
                    <tr className="border-b border-slate-50">
                      {[
                        ['client', t('dashboard.thClient')],
                        ['transporteur', t('dashboard.thTransporteur')],
                        ['status', t('dashboard.thStatus')],
                        ['amount', t('dashboard.thAmount')],
                        ['date', t('dashboard.thDate')],
                      ].map(([key, h]) => (
                        <th key={key} className="text-left text-xs font-medium text-slate-400 pb-2 pr-3 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {recentCommandes.map((c: any) => (
                      <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                        
                        <td className="py-2.5 pr-3 font-medium text-slate-700 whitespace-nowrap">{c.clientName}</td>
                        <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">{c.transporteur}</td>
                        <td className="py-2.5 pr-3"><StatusBadge status={c.status} /></td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-800 whitespace-nowrap text-xs">{fmt(c.totalPrice)}</td>
                        <td className="py-2.5 text-xs text-slate-400 whitespace-nowrap">{c.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </Card>

        <Card title={t('dashboard.cardLowStock')}>
          {lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                <Icon d="M20 6L9 17l-5-5" size={18} />
              </div>
              <p className="text-sm font-medium text-slate-600">{t('dashboard.allStockHealthy')}</p>
              <p className="text-xs text-slate-400">{t('dashboard.noItemsBelow10')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {lowStockItems.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                      <Icon d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" size={12} />
                    </div>
                    <span className="text-xs font-medium text-slate-700 truncate">{item.productName}</span>
                  </div>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ml-2
                    ${item.quantity === 0 ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-700'}`}>
                    {t('dashboard.unitsLeft', { count: item.quantity })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* ── Orders trend + Activity by user ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        <Card title={t('dashboard.cardOrders30')}>
          <OrdersTrendLine data={ordersByDay} />
        </Card>

        {/* Activity by user */}
        <Card title={t('dashboard.cardActivityByUser')} className="lg:col-span-2">
          {(!data.activityByUser || data.activityByUser.length === 0)
            ? <p className="text-sm text-slate-300 text-center py-6">{t('dashboard.noActivityMonth')}</p>
            : (
              <div className="space-y-3">
                {data.activityByUser.map((u: any, i: number) => {
                  const max = data.activityByUser[0]?.actionCount || 1;
                  const pct = (u.actionCount / max) * 100;
                  const colors = ['#6c63ff','#8b5cf6','#10b981','#f59e0b','#f43f5e','#3b82f6','#ec4899','#14b8a6'];
                  const avatarCls = [
                    'bg-indigo-100 text-indigo-600','bg-violet-100 text-violet-600',
                    'bg-emerald-100 text-emerald-600','bg-amber-100 text-amber-600',
                    'bg-pink-100 text-pink-600','bg-blue-100 text-blue-600',
                    'bg-pink-100 text-pink-600','bg-teal-100 text-teal-600',
                  ];
                  const initials = u.name.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();
                  return (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${avatarCls[i % avatarCls.length]}`}>
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-slate-700 truncate">{u.name}</span>
                          <span className="text-sm font-bold text-slate-800 ml-3 flex-shrink-0">
                            {u.actionCount} <span className="text-xs font-normal text-slate-400">{t('dashboard.actionsUnit')}</span>
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500"
                               style={{ width: `${pct}%`, background: colors[i % colors.length] }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </Card>

      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════════════════════
const DashboardHome = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, loading, error } = useFetch(getDashboard);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return t('dashboard.goodMorning');
    if (h < 18) return t('dashboard.goodAfternoon');
    return t('dashboard.goodEvening');
  };

  if (loading) return <DashSkeleton />;

  if (error) return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-sm mx-auto mt-16 bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
        <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center mx-auto mb-3">
          <Icon d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z M12 9v4 M12 17h.01" size={20} />
        </div>
        <p className="text-sm font-semibold text-red-700 mb-1">{t('dashboard.loadFailed')}</p>
        <p className="text-xs text-red-400">{error}</p>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-full">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">
          {greeting()}, {user?.name?.split(' ')[0]}
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          {new Date().toLocaleDateString('en-TN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {data?.role === 'SUPER_ADMIN'     && <SuperAdminDashboard data={data} />}
      {data?.role === 'COMPANY_MANAGER' && <ManagerDashboard    data={data} />}
      {data?.role !== 'SUPER_ADMIN' && data?.role !== 'COMPANY_MANAGER' && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center">
            <Icon d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z M9 22V12h6v10" size={22} />
          </div>
          <p className="text-slate-500 font-medium text-sm">{t('dashboard.noRoleView')}</p>
        </div>
      )}
    </div>
  );
};

export default DashboardHome;