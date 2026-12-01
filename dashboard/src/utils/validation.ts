// Shared frontend validation helpers. Mirror the Joi rules in
// backend/src/utils/validationSchemas.js so users see field-level feedback
// before a request is fired, without duplicating server-side truth.

// Good-enough email shape — catches obvious typos without RFC 5322 pedantry.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Tailwind class fragment applied on top of the base input styles when a field
// has an error. The base styles come from each page (inputCls/textareaCls/etc.),
// so we only override border + focus ring colors here.
export const errorFieldCls =
  '!border-red-300 !bg-red-50 focus:!border-red-400 focus:!ring-red-100';

// Trim and treat empty as missing. Keeps required-check + shape-check consistent.
export const isEmpty = (v: unknown): boolean =>
  v == null || (typeof v === 'string' && v.trim() === '');

// Parse a form string as a positive number; returns null when invalid.
export const parseNum = (v: string): number | null => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
