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

/** "Land 12b – Walle B" → "12b Walle B" for the label card; names without a dash stay as they are. */
export function cardName(name: string): string {
  const parts = name.split(/\s+[–—-]\s+/)
  if (parts.length < 2) return name.trim()
  return `${shortName(name)} ${parts.slice(1).join(' – ')}`.trim()
}

/**
 * The glass label cards: the full card (name + crop and size) when the field is big enough on screen,
 * a small dot and number when it is not, nothing when zoomed far out.
 */
export function cardFits(name: string, sub: string, w: number, h: number): 'full' | 'short' | 'none' {
  if (h >= 36 && w >= Math.max(cardName(name).length * 6.6, sub.length * 5.2) + 26) return 'full'
  if (h >= 18 && w >= shortName(name).length * 8.5 + 30) return 'short'
  return 'none'
}
