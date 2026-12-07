/** "Land 12b – Walle B" → "12b"; names without a number keep their first word ("OUD – Ou Skool" → "OUD"). */
export function shortName(name: string): string {
  const n = name.trim().replace(/^(land|kamp|camp|veld)\s+/i, '')
  const first = n.split(/\s*[–—-]\s*|\s+/)[0]
  return first || n
}

/**
 * Which label fits on a field drawn w × h pixels at the current zoom: the full name, just its number,
 * or nothing (zoomed far out, so the names don't pile on top of each other).
 */
export function labelFits(name: string, w: number, h: number): 'full' | 'short' | 'none' {
  if (h >= 22 && w >= name.length * 7.5 + 18) return 'full'
  if (h >= 16 && w >= shortName(name).length * 9 + 14) return 'short'
  return 'none'
}
