/** Where the last-seen farm data is kept on the phone (see bootstrap.tsx). */
export const CACHE_KEY = 'farm.cache'

/** Forget the saved farm data, e.g. when someone logs out on a shared phone. */
export function clearSavedData() {
  try { localStorage.removeItem(CACHE_KEY) } catch { /* private mode */ }
}

/** True if this data comes back exactly the same after saving as text (no Maps, Sets, Dates, Files...). */
export function jsonSafe(v: unknown, depth = 0): boolean {
  if (v === null || ['string', 'number', 'boolean', 'undefined'].includes(typeof v)) return true
  if (depth > 4) return true
  if (Array.isArray(v)) return v.slice(0, 20).every((x) => jsonSafe(x, depth + 1))
  if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.values(v as object).every((x) => jsonSafe(x, depth + 1))
  return false
}
