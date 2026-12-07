import { useSyncExternalStore } from 'react'
import { formatDateShort } from './format'
import type { Lang } from './i18n'

/** How date boxes show a date. South Africa writes the day first; American month-first is not offered. */
export type DateFormat = 'dmy' | 'dmonthy' | 'ymd'
export const DATE_FORMATS: DateFormat[] = ['dmy', 'dmonthy', 'ymd']
const KEY = 'farm.dateFormat'

/** "2027-03-31" → 31/03/2027, 31 Mar 2027 or 2027-03-31. */
export function showDate(iso: string, fmt: DateFormat, lang: Lang = 'en'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return iso
  const [, y, mo, d] = m
  if (fmt === 'ymd') return `${y}-${mo}-${d}`
  if (fmt === 'dmonthy') return formatDateShort(iso, lang)
  return `${d}/${mo}/${y}`
}

/** What an empty box shows, so it is clear which way round to read it. */
export function emptyDate(fmt: DateFormat, lang: Lang = 'en'): string {
  const af = lang === 'af'
  if (fmt === 'ymd') return af ? 'jjjj-mm-dd' : 'yyyy-mm-dd'
  if (fmt === 'dmonthy') return af ? 'dag maand jaar' : 'day month year'
  return af ? 'dd/mm/jjjj' : 'dd/mm/yyyy'
}

const listeners = new Set<() => void>()
function read(): DateFormat {
  try {
    const v = localStorage.getItem(KEY) as DateFormat | null
    return v && DATE_FORMATS.includes(v) ? v : 'dmy'
  } catch { return 'dmy' }
}
export function setDateFormat(f: DateFormat) {
  try { localStorage.setItem(KEY, f) } catch { /* private mode: keep for this visit only */ }
  listeners.forEach((l) => l())
}
/** The chosen date format on this phone or computer (Settings → Date format). */
export function useDateFormat(): DateFormat {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, read, () => 'dmy')
}
