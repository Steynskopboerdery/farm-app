// Doses due: for each flock and kind of dose, the newest record that has a "next due" date.
// A newer dose of the same kind (and product, when given) for the same flock replaces the older reminder.
import { daysBetween } from './dates'

export interface DoseEvent { id: string; group_id: string | null; type: string; product: string | null; date: string; next_due: string | null }
export interface DoseDue { event: DoseEvent; days: number }

export function dosesDue(events: DoseEvent[], today: string, aheadDays = 30): DoseDue[] {
  const latest = new Map<string, DoseEvent>()
  const sorted = [...events].filter((e) => e.group_id && (e.type === 'vaccination' || e.type === 'dosing'))
    .sort((a, b) => b.date.localeCompare(a.date))
  for (const e of sorted) {
    const key = `${e.group_id}|${e.type}|${(e.product ?? '').trim().toLowerCase()}`
    if (!latest.has(key)) latest.set(key, e)
  }
  return [...latest.values()]
    .filter((e) => e.next_due)
    .map((e) => ({ event: e, days: daysBetween(today, e.next_due!) }))
    .filter((d) => d.days <= aheadDays)
    .sort((a, b) => a.days - b.days)
}
