// Quick Receipt: reading a slip (photo or PDF), and saving it as cost lines or as money received.
// Reading is free and on the phone (the same text reader as for old farm maps). If the farm ever switches on the
// online reader (Supabase secret ANTHROPIC_API_KEY), photos go there first because it reads messy slips better.
import { useQuery } from '@tanstack/react-query'
import { useFarmId } from '../farm/FarmProvider'
import { shrink } from '../features/dashboard/HeroPhoto'
import { classify, looksLikeIncome, rulesToLearn, supplierKey, type Allocation, type Rule } from './calc/classify'
import { parseReceipt, type PaymentMethod } from './calc/receiptParse'
import { readText } from './ocr'
import { photoDataUrl, readPhoto, readReceiptCloudflare, type ReceiptReading } from './readPhoto'
import { ALL_DIVISIONS, categoriesIn, type CustomCategory, type Division } from './receiptCategories'
import { supabase, type Tables } from './supabase'

export type Receipt = Tables<'receipts'>

async function rows<T>(p: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data ?? []
}

/** The farm's own categories, including deleted ones (old entries still show their name). */
export function useCustomCategories() {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['cost_categories', farmId],
    queryFn: () => rows(supabase.from('cost_categories').select('*').eq('farm_id', farmId).order('name')),
  })
}

export function useCategoryRules() {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['category_rules', farmId],
    queryFn: () => rows(supabase.from('category_rules').select('*').eq('farm_id', farmId)),
  })
}

export function useReceipts(kind?: 'expense' | 'income') {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['receipts', farmId, kind ?? 'all'],
    queryFn: () => {
      let q = supabase.from('receipts').select('*').eq('farm_id', farmId).is('deleted_at', null)
      if (kind) q = q.eq('kind', kind)
      return rows(q.order('date', { ascending: false }).limit(300))
    },
  })
}

/** Opens a stored slip (private storage, link valid 10 minutes). */
export async function openStoredReceipt(path: string) {
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 600)
  if (error) throw error
  window.open(data.signedUrl, '_blank', 'noopener')
}

// The file picked on the home screen, handed to the review screen (a File can't go in the address bar).
let pending: File | null = null
export const setPendingReceipt = (f: File | null) => { pending = f }
export const takePendingReceipt = () => { const f = pending; pending = null; return f }

export interface ReadLine { description: string; quantity: number | null; unit: string | null; amount: number | null; suggested?: { category: string; confidence?: 'high' | 'medium' | 'low' } | null }
export interface Reading {
  supplier: string | null
  date: string | null
  total: number | null
  vat: number | null
  payment: PaymentMethod | null
  kind: 'expense' | 'income'
  items: ReadLine[]
  confidence: 'high' | 'medium' | 'low'
  reader: 'ai' | 'phone'
  text: string
}

const AI_OFF_KEY = 'farmplans.receiptAi.off'
function aiLooksOff(): boolean {
  try { return Number(localStorage.getItem(AI_OFF_KEY) ?? 0) > Date.now() } catch { return false }
}
function markAiOff() {
  try { localStorage.setItem(AI_OFF_KEY, String(Date.now() + 86400e3)) } catch { /* private mode */ }
}

async function pdfLines(file: File, onProgress?: (p: number) => void): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const out: string[] = []
  for (let p = 1; p <= Math.min(doc.numPages, 3); p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    // Pieces of text on the same height make one line, left to right.
    const byY = new Map<number, { x: number; s: string }[]>()
    for (const it of content.items as { str: string; transform: number[] }[]) {
      if (!it.str?.trim()) continue
      const y = Math.round(it.transform[5] / 3)
      byY.set(y, [...(byY.get(y) ?? []), { x: it.transform[4], s: it.str }])
    }
    for (const y of [...byY.keys()].sort((a, b) => b - a)) out.push(byY.get(y)!.sort((a, b) => a.x - b.x).map((x) => x.s).join(' '))
  }
  if (out.join('').length > 30) return out
  // A scanned PDF: draw the first page and read it like a photo.
  const page = await doc.getPage(1)
  const vp = page.getViewport({ scale: 2 })
  const canvas = document.createElement('canvas')
  canvas.width = vp.width; canvas.height = vp.height
  await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise
  return (await readText(canvas.toDataURL('image/png'), onProgress)).map((l) => l.text)
}

async function readOnPhone(file: File, onProgress?: (p: number) => void): Promise<Reading> {
  const lines = file.type === 'application/pdf'
    ? await pdfLines(file, onProgress)
    : (await readText(await photoDataUrl(file), onProgress)).filter((l) => l.confidence > 30).map((l) => l.text)
  const p = parseReceipt(lines)
  const text = lines.join('\n')
  return {
    supplier: p.supplier, date: p.date, total: p.total, vat: p.vat, payment: p.payment, confidence: p.confidence, reader: 'phone', text,
    kind: looksLikeIncome(text) ? 'income' : 'expense',
    items: p.items.map((i) => ({ description: i.description, quantity: i.quantity, unit: i.unit, amount: i.amount })),
  }
}

/** Reads a slip: the online reader if it is switched on, otherwise on the phone. */
export async function readReceipt(file: File, farmId: string, custom: CustomCategory[], t: (k: string) => string, onProgress?: (p: number) => void): Promise<Reading> {
  if (file.type.startsWith('image/') && !aiLooksOff()) {
    try {
      const categories = ALL_DIVISIONS.flatMap((d) => categoriesIn(d, custom).map((key) => ({
        key, division: d, name: key.startsWith('custom:') ? custom.find((c) => `custom:${c.id}` === key)?.name : t(`rcCat_${key}`),
      })))
      // Cloudflare's free reader first; the older reader (only if its key is set up) if that is not available.
      let r: ReceiptReading
      try {
        r = await readReceiptCloudflare(farmId, file, { categories })
      } catch (e) {
        // Not the owner, or the day's limit is reached: don't try the paid reader; read it on the phone below.
        if ((e as { status?: number }).status === 403 || (e as { status?: number }).status === 429) throw e
        r = await readPhoto<ReceiptReading>('receipt', farmId, file, { categories })
      }
      return {
        supplier: r.supplier, date: r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null, total: r.total_amount, vat: r.vat_amount,
        payment: r.payment_method ?? null, kind: r.kind ?? 'expense', confidence: r.confidence, reader: 'ai', text: r.description,
        items: (r.items ?? []).map((i) => ({ description: i.description, quantity: i.quantity, unit: i.unit, amount: i.amount, suggested: i.category ? { category: i.category, confidence: i.confidence } : null })),
      }
    } catch {
      // Not switched on (no key), no signal, or busy: read it on the phone instead, and don't ask again until tomorrow.
      markAiOff()
    }
  }
  return readOnPhone(file, onProgress)
}

export interface DraftLine {
  key: string
  description: string
  quantity: number | null
  unit: string | null
  amount: string
  division: Division
  category: string
  suggested: Allocation
  fieldId: string
  groupId: string
  crop: string
}

let n = 0
export function draftLines(reading: Reading, ctx: { rules: Rule[]; custom: CustomCategory[] }): DraftLine[] {
  const items = reading.items.length ? reading.items : [{ description: reading.supplier ?? '', quantity: null, unit: null, amount: reading.total }]
  return items.map((i) => {
    const a = classify({ description: `${i.description}`, suggested: i.suggested }, { supplier: reading.supplier, kind: reading.kind, ...ctx })
    return { key: `l${++n}`, description: i.description, quantity: i.quantity, unit: i.unit, amount: i.amount != null ? String(i.amount) : '', division: a.division, category: a.category, suggested: a, fieldId: '', groupId: '', crop: '' }
  })
}

export interface SaveInput {
  farmId: string
  file: File | null
  kind: 'expense' | 'income'
  supplier: string
  date: string
  total: number | null
  vat: number | null
  payment: PaymentMethod | null
  seasonId: string | null
  reader: 'ai' | 'phone' | 'manual'
  reading: Reading | null
  lines: (DraftLine & { amountNum: number })[]
  rules: Rule[]
}

/** Saves the slip, its lines (costs, or a sale with its lines), the original photo, and what was learned. */
export async function saveReceipt(s: SaveInput): Promise<{ receiptId: string; learned: number }> {
  const { data: rec, error } = await supabase.from('receipts').insert({
    farm_id: s.farmId, kind: s.kind, date: s.date, supplier: s.supplier || null, total_amount: s.total, vat_amount: s.vat,
    payment_method: s.payment, reader: s.reader, reading: s.reading ? JSON.parse(JSON.stringify({ ...s.reading, text: s.reading.text.slice(0, 4000) })) : null,
  }).select('id').single()
  if (error) throw error

  let path: string | null = null
  if (s.file) {
    const isPdf = s.file.type === 'application/pdf'
    path = `${s.farmId}/receipt-${rec.id}.${isPdf ? 'pdf' : 'jpg'}`
    const up = await supabase.storage.from('receipts').upload(path, isPdf ? s.file : await shrink(s.file), { contentType: isPdf ? 'application/pdf' : 'image/jpeg', upsert: true })
    if (up.error) throw up.error
    const { error: e2 } = await supabase.from('receipts').update({ file_path: path }).eq('id', rec.id)
    if (e2) throw e2
  }

  const sum = s.lines.reduce((a, l) => a + l.amountNum, 0)
  const vatShare = (amount: number) => (s.vat && sum ? Math.round((s.vat * amount / sum) * 100) / 100 : null)
  if (s.kind === 'expense') {
    const { error: e3 } = await supabase.from('costs').insert(s.lines.map((l) => ({
      farm_id: s.farmId, date: s.date, amount: l.amountNum, vat_amount: vatShare(l.amountNum), supplier: s.supplier || null,
      description: l.description || null, division: l.division, category: l.category, receipt_id: rec.id, receipt_path: path,
      field_id: l.fieldId || null, group_id: l.groupId || null, crop: l.crop || null, season_id: s.seasonId,
    })))
    if (e3) throw e3
  } else {
    let customerId: string | null = null
    if (s.supplier) {
      const { data: found } = await supabase.from('customers').select('id').eq('farm_id', s.farmId).ilike('name', s.supplier.replace(/[\\%_]/g, (c) => `\\${c}`)).is('deleted_at', null).limit(1)
      customerId = found?.[0]?.id ?? null
      if (!customerId) {
        const { data: made, error: e4 } = await supabase.from('customers').insert({ farm_id: s.farmId, name: s.supplier }).select('id').single()
        if (e4) throw e4
        customerId = made.id
      }
    }
    const main = [...s.lines].sort((a, b) => b.amountNum - a.amountNum)[0]
    const { data: sale, error: e5 } = await supabase.from('sales').insert({
      farm_id: s.farmId, date: s.date, customer_id: customerId, description: s.supplier || null, receipt_id: rec.id,
      category: main?.category ?? null, season_id: s.seasonId, notes: null,
    }).select('id').single()
    if (e5) throw e5
    const { error: e6 } = await supabase.from('sale_items').insert(s.lines.map((l) => {
      const q = l.quantity && l.quantity > 0 ? l.quantity : 1
      return {
        farm_id: s.farmId, sale_id: sale.id, description: l.description || s.supplier || '–', quantity: q, unit: l.unit,
        unit_price: Math.round((l.amountNum / q) * 10000) / 10000, vat_applicable: !!s.vat, field_id: l.fieldId || null, group_id: l.groupId || null,
      }
    }))
    if (e6) throw e6
  }

  // Remember corrections so the next slip from this supplier sorts itself.
  const learn = rulesToLearn(s.supplier, s.lines.map((l) => ({ description: l.description, suggested: l.suggested, division: l.division, category: l.category })))
  if (learn.length) {
    const hits = new Map(s.rules.map((r) => [`${r.supplier_key}|${r.item_key}`, r.hits]))
    const { error: e7 } = await supabase.from('category_rules').upsert(
      learn.map((r) => ({ ...r, farm_id: s.farmId, hits: (hits.get(`${r.supplier_key}|${r.item_key}`) ?? 0) + 1 })),
      { onConflict: 'farm_id,supplier_key,item_key' },
    )
    if (e7) throw e7
  }
  return { receiptId: rec.id, learned: learn.length }
}

export { supplierKey }
