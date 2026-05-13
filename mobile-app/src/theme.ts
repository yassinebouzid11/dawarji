// Design tokens — mirror the dashboard's Tailwind palette so the two apps feel
// like the same product.

export const colors = {
  // Brand
  primary       : '#6c63ff',
  primaryLight  : '#8b85ff',
  primaryDark   : '#5b52e0',
  primarySoft   : '#eef0ff',

  // Status
  success       : '#10b981',
  successSoft   : '#d1fae5',
  warning       : '#f59e0b',
  warningSoft   : '#fef3c7',
  danger        : '#f43f5e',
  dangerSoft    : '#fee2e2',
  info          : '#3b82f6',
  infoSoft      : '#dbeafe',
  violet        : '#8b5cf6',
  violetSoft    : '#ede9fe',

  // Neutrals (slate scale)
  slate50       : '#f8fafc',
  slate100      : '#f1f5f9',
  slate200      : '#e2e8f0',
  slate300      : '#cbd5e1',
  slate400      : '#94a3b8',
  slate500      : '#64748b',
  slate600      : '#475569',
  slate700      : '#334155',
  slate800      : '#1e293b',
  slate900      : '#0f172a',

  white         : '#ffffff',
  background    : '#f1f5f9',
  cardBorder    : '#f1f5f9',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const shadow = {
  card: {
    shadowColor   : '#0f172a',
    shadowOffset  : { width: 0, height: 2 },
    shadowOpacity : 0.06,
    shadowRadius  : 8,
    elevation     : 2,
  },
  brand: {
    shadowColor   : '#6c63ff',
    shadowOffset  : { width: 0, height: 6 },
    shadowOpacity : 0.28,
    shadowRadius  : 12,
    elevation     : 4,
  },
};

export const text = {
  // Headings
  h1            : { fontSize: 26, fontWeight: '700' as const, color: colors.slate800 },
  h2            : { fontSize: 20, fontWeight: '700' as const, color: colors.slate800 },
  h3            : { fontSize: 16, fontWeight: '700' as const, color: colors.slate800 },

  // Body
  body          : { fontSize: 14, color: colors.slate600 },
  bodyStrong    : { fontSize: 14, fontWeight: '600' as const, color: colors.slate700 },
  small         : { fontSize: 12, color: colors.slate500 },

  // Special
  label         : { fontSize: 10, fontWeight: '700' as const, color: colors.slate400, letterSpacing: 1 },
  caption       : { fontSize: 11, color: colors.slate400 },
};

export const statusColor: Record<string, { bg: string; text: string; border: string }> = {
  pending     : { bg: '#fef3c7', text: '#b45309', border: '#fde68a' },
  in_progress : { bg: '#dbeafe', text: '#1d4ed8', border: '#bfdbfe' },
  completed   : { bg: '#d1fae5', text: '#047857', border: '#a7f3d0' },
  cancelled   : { bg: '#fee2e2', text: '#b91c1c', border: '#fecaca' },
};
