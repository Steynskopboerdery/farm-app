// Tax helpers for the farm's yearly return. They prepare figures for the accountant; they do not file anything.
// Tax year: 1 March – end of February (see taxYear in exportData.ts).

const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * SARS standard values of livestock per animal (Income Tax Act, First Schedule, regulations Part D).
 * A farmer may instead use own values, at most 20% away from these, and must keep to them.
 * Heifers/tollies: R30 at 2–3 years, R14 at 1–2 years. Lambs: the regulation lists weaned lambs at R2.
 */
export const STANDARD_VALUES: Record<string, Record<string, number>> = {
  cattle: { bulls: 50, oxen: 40, cows: 40, heifers: 30, calves: 4 },
  sheep: { rams: 6, ewes: 6, wethers: 6, hoggets: 2, lambs: 2 },
}

export function standardValue(species: string, cls: string): number {
  return STANDARD_VALUES[species]?.[cls] ?? 0
}

/** True when a chosen value is within 20% of the SARS standard value (or there is no standard value). */
export function withinTwentyPercent(species: string, cls: string, value: number): boolean {
  const s = standardValue(species, cls)
  if (!s) return true
  return value >= s * 0.8 - 1e-9 && value <= s * 1.2 + 1e-9
}

export interface LivestockLine { species: string; class: string; quantity: number; value_each: number }

export function livestockTotal(lines: LivestockLine[]): number {
  return r2(lines.reduce((s, l) => s + l.quantity * l.value_each, 0))
}

/** The day before a tax year starts = the end of the previous tax year (opening stock date). */
export function dayBefore(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

// ---------- Wear and tear ----------

export type WearMethod = '12b' | 'straight' | 'small'
export interface AssetLite { bought_on: string; cost: number; method: WearMethod | string; years: number | null; sold_on: string | null; sold_for: number | null }

/** Start year of the tax year that contains `day` (March–February). */
export function taxYearStart(day: string): number {
  const y = Number(day.slice(0, 4))
  return Number(day.slice(5, 7)) >= 3 ? y : y - 1
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000) + 1

/** Allowance for one tax year (given by its start year), before any sale is taken into account. */
function allowanceFor(a: AssetLite, start: number): number {
  const cost = Number(a.cost)
  const first = taxYearStart(a.bought_on)
  if (start < first) return 0
  if (a.method === 'small') return start === first ? cost : 0
  if (a.method === '12b') {
    // Section 12B farming machinery: 50% in the year it is brought into use, then 30%, then 20%.
    const share = [0.5, 0.3, 0.2][start - first] ?? 0
    return r2(cost * share)
  }
  // Straight line over the chosen years, the first and last year counted by days used.
  const years = Math.max(1, Number(a.years) || 1)
  const perYear = cost / years
  const from = start === first ? a.bought_on : `${start}-03-01`
  const to = `${start + 1}-02-${(start + 1) % 4 === 0 ? 29 : 28}`
  const yearDays = daysBetween(`${start}-03-01`, to)
  return r2(perYear * Math.min(1, daysBetween(from, to) / yearDays))
}

export interface WearResult { opening: number; allowance: number; closing: number; sold: boolean; soldFor: number | null; recoupment: number | null }

/**
 * Wear and tear for one asset in one tax year: value left at the start (tax value), this year's allowance,
 * value left at the end. In the year of sale there is no allowance; the difference between the price and
 * the tax value left is shown (above: recoupment, taxed; below: a loss the accountant may claim).
 */
export function wearAndTear(a: AssetLite, start: number): WearResult {
  const cost = Number(a.cost)
  const first = taxYearStart(a.bought_on)
  const soldStart = a.sold_on ? taxYearStart(a.sold_on) : null
  let claimed = 0
  for (let y = first; y < start; y++) {
    if (soldStart != null && y >= soldStart) break
    claimed += allowanceFor(a, y)
  }
  claimed = Math.min(cost, r2(claimed))
  const none = { opening: 0, allowance: 0, closing: 0, sold: false, soldFor: null, recoupment: null }
  if (start < first) return none
  if (soldStart != null && soldStart < start) return { ...none, sold: true }
  const left = r2(cost - claimed) // tax value still to claim at the start of this year (or when bought)
  const opening = start === first ? 0 : left
  if (soldStart === start) {
    const price = Number(a.sold_for ?? 0)
    return { opening, allowance: 0, closing: 0, sold: true, soldFor: price, recoupment: r2(price - left) }
  }
  const allowance = r2(Math.min(left, allowanceFor(a, start)))
  return { opening, allowance, closing: r2(left - allowance), sold: false, soldFor: null, recoupment: null }
}

// ---------- Monthly employer return (EMP201) ----------

export const SDL_RATE = 0.01
/** Farms paying less than this a year in wages do not pay the skills levy. */
export const SDL_THRESHOLD_YEAR = 500_000

export interface PayRunLite { id: string; pay_date: string; status: string }
export interface PayLineLite { pay_run_id: string; gross: number; paye: number; uif_employee: number; uif_employer: number }
export interface Emp201Month { month: string; gross: number; paye: number; uif: number; sdl: number; total: number; due: string; runs: number }

/** Due date: the 7th of the next month (pay earlier when the 7th is on a weekend or public holiday). */
export function emp201Due(month: string): string {
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7))
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1
  return `${ny}-${String(nm).padStart(2, '0')}-07`
}

/** Totals per month of pay date, finalised pay runs only, for the months from `from` to `to` (YYYY-MM-DD). */
export function emp201Months(runs: PayRunLite[], lines: PayLineLite[], from: string, to: string, paysSdl: boolean): Emp201Month[] {
  const byMonth = new Map<string, Emp201Month>()
  const final = runs.filter((r) => r.status === 'final' && r.pay_date >= from && r.pay_date <= to)
  for (const r of final) {
    const month = r.pay_date.slice(0, 7)
    const m = byMonth.get(month) ?? { month, gross: 0, paye: 0, uif: 0, sdl: 0, total: 0, due: emp201Due(month), runs: 0 }
    m.runs++
    for (const l of lines.filter((x) => x.pay_run_id === r.id)) {
      m.gross += Number(l.gross); m.paye += Number(l.paye); m.uif += Number(l.uif_employee) + Number(l.uif_employer)
    }
    byMonth.set(month, m)
  }
  return [...byMonth.values()].sort((a, b) => (a.month < b.month ? -1 : 1)).map((m) => {
    const sdl = paysSdl ? r2(m.gross * SDL_RATE) : 0
    return { ...m, gross: r2(m.gross), paye: r2(m.paye), uif: r2(m.uif), sdl, total: r2(m.paye + m.uif + sdl) }
  })
}

// ---------- Livestock lines for the page and the files ----------

export interface LsLine { species: string; cls: string; open: number | null; close: number | null; value: number; closeFromGroups: boolean }
export interface SavedCount { as_at: string; species: string; class: string; quantity: number; value_each: number }
export interface GroupCount { species: string; class: string; quantity: number }

/**
 * One line per species/class: start count (saved at the day before the tax year), end count (saved at the year
 * end, or, when `prefill`, today's animal-group numbers), and the rand per animal used.
 */
export function livestockLines(saved: SavedCount[], groups: GroupCount[], openDate: string, closeDate: string, prefill: boolean, classes: Record<string, string[]>): LsLine[] {
  const openSaved = saved.filter((r) => r.as_at === openDate)
  const closeSaved = saved.filter((r) => r.as_at === closeDate)
  const useGroups = prefill && closeSaved.length === 0
  const species = new Set<string>([...groups.map((g) => g.species), ...openSaved.map((r) => r.species), ...closeSaved.map((r) => r.species)])
  const order = ['sheep', 'cattle', ...[...species].filter((s) => s !== 'sheep' && s !== 'cattle').sort()]
  const out: LsLine[] = []
  for (const sp of order) {
    if (!species.has(sp)) continue
    const list = new Set([...(classes[sp] ?? []), ...saved.filter((r) => r.species === sp).map((r) => r.class), ...groups.filter((g) => g.species === sp).map((g) => g.class)])
    for (const cls of list) {
      const o = openSaved.find((r) => r.species === sp && r.class === cls)
      const c = closeSaved.find((r) => r.species === sp && r.class === cls)
      const now = groups.filter((g) => g.species === sp && g.class === cls).reduce((s, g) => s + Number(g.quantity), 0)
      out.push({
        species: sp, cls,
        open: o ? Number(o.quantity) : null,
        close: c ? Number(c.quantity) : useGroups && now ? now : null,
        value: Number(c?.value_each ?? o?.value_each ?? standardValue(sp, cls)),
        closeFromGroups: !c && useGroups && !!now,
      })
    }
  }
  return out
}

// ---------- Where to read more (SARS) ----------

/** Official SARS pages for each part of the Tax year page. Labels are words keys `tax_link_<id>`. */
export const TAX_LINKS = [
  { id: 'farming', url: 'https://www.sars.gov.za/legal-pub-guide-it35-guide-on-the-taxation-of-farming-operations' },
  { id: 'livestock', url: 'https://www.sars.gov.za/wp-content/uploads/Docs/LiveStockValues/Live-stock-values.pdf' },
  { id: 'wear', url: 'https://www.sars.gov.za/lapd-intr-in-2012-47-wear-and-tear-depreciation-allowance' },
  { id: 'emp201', url: 'https://www.sars.gov.za/types-of-tax/pay-as-you-earn/emp-201-completion/' },
  { id: 'employer', url: 'https://www.sars.gov.za/guide-for-employers-in-respect-of-employees-tax-2027/' },
  { id: 'uif', url: 'https://www.sars.gov.za/types-of-taxes/unemployment-insurance-fund/' },
  { id: 'sdl', url: 'https://www.sars.gov.za/types-of-taxes/skills-development-levy/' },
  { id: 'small', url: 'https://www.sars.gov.za/legal-pub-guide-gen09-tax-guide-for-small-businesses' },
  { id: 'efiling', url: 'https://www.sarsefiling.co.za' },
] as const
