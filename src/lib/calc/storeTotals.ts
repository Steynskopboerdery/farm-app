// Stock-take and season totals for the store.

export interface CountLine { itemId: string; inApp: number; counted: number; diff: number }

/** Items where the count differs from the app's number. Empty counts are skipped (not counted yet). */
export function stockTakeLines(stock: Map<string, number>, counts: Record<string, string>): CountLine[] {
  const out: CountLine[] = []
  for (const [itemId, raw] of Object.entries(counts)) {
    if (raw == null || raw.trim() === '') continue
    const counted = Number(raw.replace(',', '.'))
    if (!Number.isFinite(counted) || counted < 0) continue
    const inApp = Math.round((stock.get(itemId) ?? 0) * 1000) / 1000
    const diff = Math.round((counted - inApp) * 1000) / 1000
    out.push({ itemId, inApp, counted, diff })
  }
  return out
}

export interface Op { type: string; product: string | null; total_amount: number | null; unit: string | null; rate: number | null; rate_unit: string | null; field_id: string; cost: number | null; date: string }
export interface ProductTotal {
  product: string
  unit: string
  total: number
  cost: number
  fields: { fieldId: string; total: number; times: number; lastDate: string }[]
  times: number
}

/** Total of each product used in a list of spray / fertiliser records, with the fields it went on. */
export function productTotals(ops: Op[]): ProductTotal[] {
  const by = new Map<string, ProductTotal>()
  for (const o of ops) {
    const name = (o.product ?? '').trim() || '–'
    const unit = o.unit ?? ''
    const key = `${name.toLowerCase()}|${unit}`
    let p = by.get(key)
    if (!p) { p = { product: name, unit, total: 0, cost: 0, fields: [], times: 0 }; by.set(key, p) }
    const amount = Number(o.total_amount) || 0
    p.total += amount
    p.cost += Number(o.cost) || 0
    p.times += 1
    let f = p.fields.find((x) => x.fieldId === o.field_id)
    if (!f) { f = { fieldId: o.field_id, total: 0, times: 0, lastDate: o.date }; p.fields.push(f) }
    f.total += amount
    f.times += 1
    if (o.date > f.lastDate) f.lastDate = o.date
  }
  const list = [...by.values()]
  for (const p of list) {
    p.total = Math.round(p.total * 1000) / 1000
    p.fields.sort((a, b) => b.total - a.total)
  }
  return list.sort((a, b) => a.product.localeCompare(b.product))
}
