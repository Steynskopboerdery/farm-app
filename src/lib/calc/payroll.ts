// Wages for a pay period: basic pay from the rate (per month, day or hour) and the days or hours worked from the
// work diary, plus overtime and bonus; then UIF (1% from the worker and 1% from the farm, up to the monthly
// ceiling), PAYE (entered by the owner) and other deductions.
//
// PAYE is not worked out here: SARS tables change every year and most farm workers earn below the tax threshold.
// The app warns when someone's pay, counted over a year, is above the threshold.

export type PayBasis = 'monthly' | 'daily' | 'hourly'

/** UIF: 1% each from worker and employer, on pay up to R17 712 a month (so at most R177.12 each a month). */
export const UIF_RATE = 0.01
export const UIF_CEILING_MONTH = 17712
/** Below this yearly pay no PAYE is due for someone under 65 (SARS, 2025/26 tax year). */
export const TAX_THRESHOLD_YEAR = 95750

const r2 = (n: number) => Math.round(n * 100) / 100
const DAY = 86400e3
export const daysIn = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY) + 1
/** How many months a period is (a calendar month = 1). */
export const monthsIn = (from: string, to: string) => r2(daysIn(from, to) / (365 / 12))

export interface DiaryLite { staff_id: string; date: string; hours: number | null }

/** Days worked (diary dates with hours, or any entry) and hours worked in the period, for one worker. */
export function worked(diary: DiaryLite[], staffId: string, from: string, to: string) {
  const mine = diary.filter((d) => d.staff_id === staffId && d.date >= from && d.date <= to)
  return { days: new Set(mine.map((d) => d.date)).size, hours: r2(mine.reduce((s, d) => s + Number(d.hours ?? 0), 0)) }
}

/** Starting units for a worker: months for monthly pay, days or hours from the diary. */
export function defaultUnits(basis: PayBasis, from: string, to: string, w: { days: number; hours: number }) {
  if (basis === 'monthly') { const m = monthsIn(from, to); return m > 0.9 && m < 1.1 ? 1 : m }
  return basis === 'daily' ? w.days : w.hours
}

export interface PayInput {
  basis: PayBasis
  rate: number
  units: number
  overtime?: number
  bonus?: number
  deductions?: number
  paye?: number
  uif: boolean
  periodMonths: number
}
export interface PayResult { basic: number; gross: number; uifEmployee: number; uifEmployer: number; paye: number; deductions: number; net: number; payeHint: boolean }

export function payLine(p: PayInput): PayResult {
  const basic = r2(p.rate * p.units)
  const gross = r2(basic + (p.overtime ?? 0) + (p.bonus ?? 0))
  const ceiling = UIF_CEILING_MONTH * Math.max(p.periodMonths, 0.01)
  const uif = p.uif ? r2(Math.min(gross, ceiling) * UIF_RATE) : 0
  const paye = r2(p.paye ?? 0)
  const deductions = r2(p.deductions ?? 0)
  const yearly = p.periodMonths > 0 ? (gross / p.periodMonths) * 12 : 0
  return { basic, gross, uifEmployee: uif, uifEmployer: uif, paye, deductions, net: r2(gross - uif - paye - deductions), payeHint: yearly > TAX_THRESHOLD_YEAR && paye === 0 }
}

export interface RunTotals { gross: number; net: number; uifEmployee: number; uifEmployer: number; paye: number; cost: number }
export function runTotals(lines: { gross: number; net: number; uif_employee: number; uif_employer: number; paye: number }[]): RunTotals {
  const sum = (k: 'gross' | 'net' | 'uif_employee' | 'uif_employer' | 'paye') => r2(lines.reduce((s, l) => s + Number(l[k]), 0))
  const t = { gross: sum('gross'), net: sum('net'), uifEmployee: sum('uif_employee'), uifEmployer: sum('uif_employer'), paye: sum('paye') }
  // What the farm pays in total: wages plus its own UIF share.
  return { ...t, cost: r2(t.gross + t.uifEmployer) }
}

/** The usual next pay period after the last one: same length, starting the day after. Default: this calendar month,
 * or last month in the first ten days of a month (wages are usually done just after the month ends). */
export function nextPeriod(last: { period_start: string; period_end: string } | null, today: string) {
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
  if (!last) {
    let y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7))
    if (Number(today.slice(8, 10)) <= 10) { m -= 1; if (m === 0) { m = 12; y -= 1 } }
    return { start: `${y}-${String(m).padStart(2, '0')}-01`, end: iso(Date.UTC(y, m, 0, 12)) }
  }
  const start = iso(Date.parse(`${last.period_end}T12:00:00Z`) + DAY)
  const len = daysIn(last.period_start, last.period_end)
  // Whole months stay whole months.
  if (last.period_start.endsWith('-01') && len >= 28) {
    const y = Number(start.slice(0, 4)), m = Number(start.slice(5, 7))
    return { start, end: iso(Date.UTC(y, m, 0, 12)) }
  }
  return { start, end: iso(Date.parse(`${start}T12:00:00Z`) + (len - 1) * DAY) }
}
