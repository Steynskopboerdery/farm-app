// Shared by the Cloudflare Worker (worker/index.ts) that reads receipt photos with Cloudflare Workers AI.
// Kept free of browser and Worker APIs so it can be tested.

export interface AiCategory { key: string; division: string; name?: string }

/** Vision models on Cloudflare Workers AI, best first; the next is tried if one fails or is unavailable. */
export const RECEIPT_MODELS = ['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/mistralai/mistral-small-3.1-24b-instruct'] as const

/** Most photo readings a farm may do in a day (stops a stuck phone or misuse running up costs). */
export const DAILY_AI_LIMIT = 60

export function receiptPrompt(cats: AiCategory[]): string {
  return [
    'This is a photo of a receipt, invoice or payout slip for a South African farm. Read it and answer ONLY with JSON.',
    'Amounts are in Rand; total_amount is the final amount including VAT. Use null for anything you cannot read. Dates as YYYY-MM-DD.',
    'List every line separately with its own category key from the list below (one slip can cover several).',
    'If the slip pays the farm (wool, livestock or crop sale, remittance), kind is "income", otherwise "expense".',
    'Set a line\'s confidence to "low" when you are guessing.',
    'JSON shape: {"supplier":string|null,"date":string|null,"total_amount":number|null,"vat_amount":number|null,',
    '"payment_method":"cash"|"card"|"eft"|"account"|"other"|null,"kind":"expense"|"income","description":string,',
    '"items":[{"description":string,"quantity":number|null,"unit":string|null,"amount":number|null,"category":string,"confidence":"high"|"medium"|"low"}],',
    '"confidence":"high"|"medium"|"low"}',
    cats.length ? `\nCategories (key: division / name):\n${cats.slice(0, 200).map((c) => `${c.key}: ${c.division} / ${String(c.name ?? c.key).slice(0, 60)}`).join('\n')}` : '',
  ].join('\n')
}

/** Pulls the JSON object out of a model's answer (models sometimes wrap it in ``` or add a sentence). */
export function extractJson(answer: unknown): unknown {
  if (answer && typeof answer === 'object') return answer
  const s = String(answer ?? '')
  const start = s.indexOf('{'), end = s.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('No JSON in the answer')
  return JSON.parse(s.slice(start, end + 1))
}

const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const n = Number(v.replace(/[R\s]/gi, '').replace(/,(\d{2})$/, '.$1').replace(/,/g, ''))
    return Number.isFinite(n) && v.trim() !== '' ? n : null
  }
  return null
}
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null)
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T | null): T | null => (allowed.includes(v as T) ? (v as T) : fallback)
const CONF = ['high', 'medium', 'low'] as const

/** Makes whatever the model returned safe and in the shape the app expects; unknown categories become null. */
export function cleanReceipt(raw: unknown, catKeys: string[]) {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const keys = new Set(catKeys)
  const date = str(r.date)
  const items = (Array.isArray(r.items) ? r.items : []).slice(0, 100).map((x) => {
    const i = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const cat = str(i.category)
    return {
      description: str(i.description) ?? '',
      quantity: num(i.quantity),
      unit: str(i.unit),
      amount: num(i.amount),
      category: cat && (keys.size === 0 || keys.has(cat)) ? cat : null,
      confidence: pick(i.confidence, CONF, 'low')!,
    }
  }).filter((i) => i.description || i.amount != null)
  return {
    supplier: str(r.supplier),
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    total_amount: num(r.total_amount),
    vat_amount: num(r.vat_amount),
    payment_method: pick(r.payment_method, ['cash', 'card', 'eft', 'account', 'other'] as const, null),
    kind: pick(r.kind, ['expense', 'income'] as const, 'expense')!,
    description: str(r.description) ?? '',
    items,
    // A small free model is less sure than it sounds: never report more than "medium".
    confidence: pick(r.confidence, CONF, 'low') === 'high' ? 'medium' as const : pick(r.confidence, CONF, 'low')!,
  }
}
