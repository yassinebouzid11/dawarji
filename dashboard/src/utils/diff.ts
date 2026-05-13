// Returns only the fields that differ between `original` and `current`.
// Used when submitting edit forms so we PUT just the changes — keeps audit
// logs meaningful and avoids backend dedup checks failing on unchanged values
// (e.g. the "email already exists" error when re-sending the same email).
//
// Equality rules:
//   - Primitives: strict `===`
//   - Objects / arrays: JSON.stringify comparison (good enough for our forms)

const isEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a !== 'object' || typeof b !== 'object') return false;
  return JSON.stringify(a) === JSON.stringify(b);
};

export function diff<T extends Record<string, unknown>>(original: T, current: T): Partial<T> {
  const out: Partial<T> = {};
  const keys = new Set([...Object.keys(original), ...Object.keys(current)]) as Set<keyof T>;
  for (const key of keys) {
    if (!isEqual(original[key], current[key])) {
      out[key] = current[key];
    }
  }
  return out;
}
