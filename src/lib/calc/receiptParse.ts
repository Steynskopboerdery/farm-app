// Turning the text read off a till slip or invoice (on the phone, free) into supplier, date, totals, how it was
// paid, and the lines bought. South African slips: amounts like "1 234.56", "1,234.56" or "1234,56"; dates like
// 2026-11-20, 20/11/2026 or 20 Nov 2026 (also Afrikaans month names).

export type PaymentMethod = 'cash' | 'card' | 'eft' | 'account' | 'other'
export interface ParsedLine { description: string; quantity: number | null; unit: string | null; amount: number }
export interface ParsedReceipt {
  supplier: string | null
  date: string | null
  total: number | null
  vat: number | null
  payment: PaymentMethod | null
  items: ParsedLine[]
  confidence: 'high' | 'medium' | 'low'
}

const AMOUNT = /(-?)R?\s?(?<![\d.,])((?:\d{1,3}(?:[ , ]\d{3})+|\d+)[.,]\d{2})\s*(?:[A-Z*#]{0,2})\s*$/
const TOTAL = /\b(total|totaal|tot\.|amount due|balance due|amount payable|te betaal|verskuldig|grand total|due|nett? amount|netto bedrag|bedrag|nett? proceeds|netto opbrengs|proceeds|opbrengs|amount paid|uitbetaal)\b/i
const SUBTOTAL = /\b(sub\s?-?total|subtotaal|excl|eksk)\b/i
const VAT = /\b(vat|btw|bel|tax|belasting)\b/i
const VAT_NOT_AMOUNT = /\b(vat\s*(no|nr|reg|number|#)|btw\s*(no|nr|reg)|tax invoice|belastingfaktuur|reg\.?\s*no)\b/i
const SKIP = /\b(total|totaal|sub\s?-?total|vat|btw|change|kleingeld|tender|tendered|ontvang|cash|kontant|card|kaart|visa|master|balance|saldo|rounding|afronding|due|amount|bedrag|payable|tel|fax|invoice|faktuur|receipt|kwitansie|date|datum|till|cashier|kassier|auth|approved|ref|thank|dankie|account|rekening|eft|debit|credit|items?\s*sold|qty\s*total)\b/i
const HEADER_SKIP = /\b(tax invoice|belastingfaktuur|invoice|faktuur|receipt|kwitansie|slip|copy|kopie|tel|fax|vat|btw|reg|no\.|nr\.|www|@|date|datum|time|tyd|cashier|kassier|till|branch)\b/i
const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, mrt: 3, maa: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12,
}

/** "1 234.56" / "1,234.56" / "1234,56" → 1234.56 */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[R\s ]/g, '')
  const neg = s.startsWith('-')
  s = s.replace('-', '')
  if (/^\d{1,3}(,\d{3})+\.\d{2}$/.test(s)) s = s.replace(/,/g, '')
  else if (/^\d+,\d{2}$/.test(s)) s = s.replace(',', '.')
  else s = s.replace(/,/g, '')
  const n = Number(s)
  return Number.isFinite(n) ? (neg ? -n : n) : null
}

function amountAtEnd(line: string): number | null {
  const m = line.match(AMOUNT)
  if (!m) return null
  const n = parseAmount(m[2])
  return n == null ? null : m[1] ? -n : n
}

const pad = (n: number) => String(n).padStart(2, '0')
function validDate(y: number, m: number, d: number, today: Date): string | null {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000) return null
  const iso = `${y}-${pad(m)}-${pad(d)}`
  const t = new Date(`${iso}T12:00:00Z`)
  if (Number.isNaN(t.getTime()) || t.getUTCDate() !== d) return null
  if (t.getTime() > today.getTime() + 2 * 86400e3) return null
  return iso
}

export function findDate(text: string, today = new Date()): string | null {
  for (const m of text.matchAll(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    const d = validDate(+m[1], +m[2], +m[3], today); if (d) return d
  }
  for (const m of text.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/g)) {
    const d = validDate(+m[3], +m[2], +m[1], today); if (d) return d
  }
  for (const m of text.matchAll(/\b(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?[\s-]+(\d{2,4})\b/g)) {
    const mon = MONTHS[m[2].toLowerCase().slice(0, 3)] ?? MONTHS[m[2].toLowerCase().slice(0, 4)]
    if (mon) { const d = validDate(+m[3], mon, +m[1], today); if (d) return d }
  }
  return null
}

export function findPayment(text: string): PaymentMethod | null {
  const t = text.toLowerCase()
  if (/\b(eft|electronic transfer|oorplasing|internet banking|bank transfer|direct deposit)\b/.test(t)) return 'eft'
  if (/\b(visa|mastercard|master card|debit card|credit card|card|kaart|speedpoint|tap to pay|contactless|chip|pin verified)\b/.test(t)) return 'card'
  if (/\b(on account|op rekening|account sale|debtors?|rekening|acc no|account no)\b/.test(t)) return 'account'
  if (/\b(cash|kontant)\b/.test(t)) return 'cash'
  return null
}

/** "OVERBERG AGRI (PTY) LTD" → "Overberg Agri (PTY) LTD"; short all-capital names (BKB, OVK, VKB) stay as they are. */
function title(s: string) {
  return s.split(' ').map((w) => (/^\p{Lu}{2,3}$/u.test(w) ? w : w.toLowerCase().replace(/(^|[(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()))).join(' ')
    .replace(/\b(Pty|Ltd|Bpk|Cc)\b/g, (x) => x.toUpperCase())
}

function findSupplier(lines: string[]): string | null {
  for (const raw of lines.slice(0, 8)) {
    const l = raw.replace(/[|_=*~]+/g, ' ').replace(/\s+/g, ' ').trim()
    const letters = (l.match(/\p{L}/gu) ?? []).length
    if (letters < 3 || letters / Math.max(l.length, 1) < 0.6) continue
    if (HEADER_SKIP.test(l) || /\d{3,}/.test(l)) continue
    return title(l).slice(0, 60)
  }
  return null
}

const UNIT = /\b(\d+(?:[.,]\d+)?)\s*(kg|g|l|lt|ltr|litres?|liters?|ml|t|ton|bags?|sakke?|bales?|bale|ea|each|x)\b/i

function parseItem(line: string, amount: number): ParsedLine | null {
  let desc = line.replace(AMOUNT, '').trim()
  // "2 x 45.00" or "2 @ 45.00": quantity and unit price before the line total
  let quantity: number | null = null
  const times = desc.match(/(\d+(?:[.,]\d+)?)\s*[x@*]\s*R?\s?\d+[.,]\d{2}\s*$/i)
  if (times) { quantity = Number(times[1].replace(',', '.')); desc = desc.slice(0, times.index).trim() }
  desc = desc.replace(/\s+\d+[.,]\d{2}\s*$/, '').trim() // unit price column
  const lead = desc.match(/^(\d+(?:[.,]\d+)?)\s+(?=\p{L})/u)
  if (!quantity && lead) { quantity = Number(lead[1].replace(',', '.')); desc = desc.slice(lead[0].length) }
  const u = desc.match(UNIT)
  const unit = u ? u[2].toLowerCase().replace(/^(litres?|liters?|lt|ltr)$/, 'L').replace(/^(bales?)$/, 'bale').replace(/^(bags?|sakke?)$/, 'bag') : null
  desc = desc.replace(/^[^\p{L}\d]+|[^\p{L}\d)]+$/gu, '').replace(/\s+/g, ' ').trim()
  const letters = (desc.match(/\p{L}/gu) ?? []).length
  if (letters < 3) return null
  return { description: desc.slice(0, 80), quantity, unit: unit === 'x' ? null : unit, amount }
}

export function parseReceipt(lines: string[], today = new Date()): ParsedReceipt {
  const clean = lines.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const all = clean.join('\n')
  const totals: number[] = []
  let vat: number | null = null
  const items: ParsedLine[] = []
  for (const l of clean) {
    const a = amountAtEnd(l)
    if (a == null) continue
    if (VAT.test(l) && !VAT_NOT_AMOUNT.test(l) && !TOTAL.test(l.replace(VAT, ''))) { if (a > 0) vat = vat == null ? a : Math.max(vat, a); continue }
    if (TOTAL.test(l) && !SUBTOTAL.test(l)) { totals.push(a); continue }
    if (SKIP.test(l) || SUBTOTAL.test(l)) continue
    const item = parseItem(l, a)
    if (item) items.push(item)
  }
  const amounts = clean.map(amountAtEnd).filter((x): x is number => x != null && x > 0)
  const total = totals.length ? Math.max(...totals) : items.length ? round(items.reduce((s, i) => s + i.amount, 0)) : amounts.length ? Math.max(...amounts) : null
  if (vat != null && total != null && vat >= total) vat = null
  const supplier = findSupplier(clean)
  const date = findDate(all, today)
  const sum = round(items.reduce((s, i) => s + i.amount, 0))
  const adds = total != null && items.length > 0 && Math.abs(sum - total) <= Math.max(1, total * 0.01)
  const confidence = total != null && date && supplier && adds ? 'high' : total != null && date && (supplier || items.length) ? 'medium' : 'low'
  return { supplier, date, total, vat, payment: findPayment(all), items, confidence }
}

const round = (n: number) => Math.round(n * 100) / 100
