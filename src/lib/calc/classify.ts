// Sorting one line of a slip into a division and category. In order of trust:
//   1. what the farmer corrected before for this supplier and item
//   2. what the farmer chose for this item from any supplier
//   3. the farm's own categories, when their name is on the line
//   4. the reader's suggestion (when the online reader is switched on)
//   5. the farm words list (English and Afrikaans)
//   6. what the farmer usually books this supplier under
//   7. words in the supplier's name (a fuel station, a vet)
// Anything else lands in General / Other with low confidence, so the review screen asks.
import { BUILT_INS, INCOME_WORDS, customKey, divisionOf, type CustomCategory, type Division } from '../receiptCategories'

export type Confidence = 'high' | 'medium' | 'low'
export interface Rule { supplier_key: string; item_key: string; division: string; category: string; hits: number }
export interface Allocation { division: Division; category: string; confidence: Confidence; source: 'learned' | 'custom' | 'reader' | 'words' | 'supplier' | 'none' }

/** Lower case, letters and numbers only, single spaces, padded so word starts can be found with ' word'. */
export function norm(s: string | null | undefined): string {
  return ` ${(s ?? '').toLowerCase().normalize('NFC').replace(/[^a-z0-9êëéèôöüûïîá,\-]+/g, ' ').replace(/\s+/g, ' ').trim()} `
}

const COMPANY = /\b(pty|ltd|limited|bpk|edms|beperk|cc|inc|co op|coop|co-op|kooperasie|branch|tak|store|winkel)\b/g

/** A supplier's name in a form that matches across slips ("OVERBERG AGRI (PTY) LTD - Swellendam" = "overberg agri swellendam"). */
export function supplierKey(s: string | null | undefined): string {
  return norm(s).replace(COMPANY, ' ').replace(/[0-9,\-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
}

const NOISE = new Set(['x', 'kg', 'g', 'l', 'lt', 'ltr', 'litre', 'litres', 'liter', 'ml', 'ea', 'each', 'stuk', 'per', 'qty', 'pk', 'pkt', 'and', 'en', 'the', 'die', 'van', 'of', 'for', 'vir', 'bag', 'bags', 'sak', 'sakke', 'ton', 'tons', 'mm', 'cm', 'm', 'unit', 'units', 'item'])

/** The words that identify an item ("LUCERNE BALES 10 x 25KG" = "lucerne bales"), ignoring amounts and units. */
export function itemKey(description: string | null | undefined): string {
  return norm(description).replace(/[0-9,\-]+/g, ' ').split(' ').filter((w) => w.length >= 3 && !NOISE.has(w)).slice(0, 4).join(' ')
}

/** Whether a word or phrase from the words list is on the line: short words whole, longer ones as a word start. */
function has(text: string, word: string): boolean {
  const w = norm(word).trim()
  if (!w) return false
  return w.length <= 4 ? text.includes(` ${w} `) : text.includes(` ${w}`)
}

// Breed and animal names also appear on feed, lick and medicine lines ("Dohne ewe lick"), so they count for less.
const WEAK = new Set(['buy_sheep', 'buy_cattle', 'buy_other_animals'])

export function scoreWords(text: string, kind: 'expense' | 'income') {
  const scores = new Map<string, number>()
  for (const b of BUILT_INS) {
    if ((b.division === 'income') !== (kind === 'income')) continue
    let s = 0
    for (const w of b.words) if (has(text, w)) s += Math.min(norm(w).trim().length, 10) * (WEAK.has(b.key) ? 0.4 : 1)
    if (s) scores.set(b.key, s)
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1])
}

/** Does the slip say money came in (an account sale, a remittance)? */
export function looksLikeIncome(allText: string): boolean {
  const t = norm(allText)
  return INCOME_WORDS.some((w) => has(t, w))
}

export function classify(
  item: { description: string; suggested?: { category: string; confidence?: Confidence } | null },
  ctx: { supplier: string | null; kind: 'expense' | 'income'; rules: Rule[]; custom: CustomCategory[] },
): Allocation {
  const sk = supplierKey(ctx.supplier)
  const ik = itemKey(item.description)
  const fitsKind = (division: string) => (division === 'income') === (ctx.kind === 'income')
  const live = (category: string) => !category.startsWith('custom:') || ctx.custom.some((c) => customKey(c.id) === category && !c.deleted_at)
  const usable = ctx.rules.filter((r) => fitsKind(r.division) && live(r.category))
  const pick = (r: Rule, confidence: Confidence): Allocation => ({ division: r.division as Division, category: r.category, confidence, source: 'learned' })

  if (ik) {
    const exact = usable.find((r) => r.supplier_key === sk && r.item_key === ik)
    if (exact) return pick(exact, 'high')
    const anySupplier = usable.filter((r) => r.item_key === ik).sort((a, b) => b.hits - a.hits)[0]
    if (anySupplier) return pick(anySupplier, anySupplier.supplier_key === '' || anySupplier.hits >= 2 ? 'high' : 'medium')
  }

  const text = norm(item.description)
  const own = ctx.custom.filter((c) => !c.deleted_at && fitsKind(c.division))
    .map((c) => ({ c, words: itemKey(c.name).split(' ').filter(Boolean) }))
    .filter((x) => x.words.length && x.words.every((w) => has(text, w)))
    .sort((a, b) => b.words.length - a.words.length)[0]
  if (own) return { division: own.c.division as Division, category: customKey(own.c.id), confidence: 'medium', source: 'custom' }

  if (item.suggested && live(item.suggested.category)) {
    const division = divisionOf(item.suggested.category, ctx.custom)
    if (fitsKind(division)) return { division, category: item.suggested.category, confidence: item.suggested.confidence ?? 'medium', source: 'reader' }
  }

  const scored = scoreWords(text, ctx.kind)
  if (scored.length) {
    const [best, second] = scored
    const clear = !second || best[1] >= second[1] * 1.5
    return { division: divisionOf(best[0]), category: best[0], confidence: best[1] >= 6 && clear ? 'high' : clear ? 'medium' : 'low', source: 'words' }
  }

  const bySupplier = usable.filter((r) => r.supplier_key === sk && r.item_key === '')[0]
  if (sk && bySupplier) return { ...pick(bySupplier, 'medium'), source: 'supplier' }

  const fromName = scoreWords(norm(ctx.supplier), ctx.kind)[0]
  if (fromName) return { division: divisionOf(fromName[0]), category: fromName[0], confidence: 'low', source: 'supplier' }

  return ctx.kind === 'income'
    ? { division: 'income', category: 'other_income', confidence: 'low', source: 'none' }
    : { division: 'general', category: 'other', confidence: 'low', source: 'none' }
}

/**
 * What to remember after the farmer saves a slip: each line they changed, or confirmed when the app was unsure,
 * by supplier and item; and the supplier itself when every line went to the same place.
 */
export function rulesToLearn(
  supplier: string | null,
  lines: { description: string; suggested: Allocation; division: string; category: string }[],
): { supplier_key: string; item_key: string; division: string; category: string }[] {
  const sk = supplierKey(supplier)
  const out = new Map<string, { supplier_key: string; item_key: string; division: string; category: string }>()
  for (const l of lines) {
    const ik = itemKey(l.description)
    const changed = l.category !== l.suggested.category
    if (!ik || !(changed || l.suggested.confidence === 'low')) continue
    out.set(`${sk}|${ik}`, { supplier_key: sk, item_key: ik, division: l.division, category: l.category })
  }
  const cats = new Set(lines.map((l) => l.category))
  if (sk && lines.length && cats.size === 1 && out.size) out.set(`${sk}|`, { supplier_key: sk, item_key: '', division: lines[0].division, category: lines[0].category })
  return [...out.values()]
}
