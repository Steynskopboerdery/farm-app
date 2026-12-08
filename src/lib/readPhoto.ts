import { FunctionsHttpError } from '@supabase/supabase-js'
import { logUsage } from './usage'
import { shrink } from '../features/dashboard/HeroPhoto'
import { supabase } from './supabase'

export interface ReceiptReading {
  supplier: string | null
  date: string | null
  total_amount: number | null
  vat_amount: number | null
  category: string
  description: string
  /** Newer reader only: how it was paid, and whether money went out or came in. */
  payment_method?: 'cash' | 'card' | 'eft' | 'account' | 'other' | null
  kind?: 'expense' | 'income'
  items: { description: string; quantity: number | null; unit: string | null; amount: number | null; category?: string | null; confidence?: 'high' | 'medium' | 'low' }[]
  confidence: 'high' | 'medium' | 'low'
}
export interface MapArea { name: string; hectares: number | null; crop: string | null; notes: string | null }
export interface FieldMapReading { fields: MapArea[]; camps: MapArea[]; notes: string | null; confidence: 'high' | 'medium' | 'low' }

async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer())
  let s = ''
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(s)
}

/**
 * Reads a receipt photo with Cloudflare Workers AI through the app's own Worker (/api/read-photo): free daily allowance,
 * no API key. Owners only, with a daily limit per farm. Throws if it is not available, so the caller can fall back.
 */
export async function readReceiptCloudflare(farmId: string, file: File, extra: Record<string, unknown> = {}): Promise<ReceiptReading> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Please sign in')
  logUsage(farmId, 'receipt', 'scan')
  const blob = await shrink(file)
  const res = await fetch('/api/read-photo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ ...extra, mode: 'receipt', farmId, image: await toBase64(blob), mediaType: 'image/jpeg' }),
  })
  const body = await res.json().catch(() => null) as { result?: ReceiptReading & { items: ReceiptReading['items'] }; error?: string } | null
  if (!res.ok || !body?.result) throw Object.assign(new Error(body?.error ?? `Reader error ${res.status}`), { status: res.status })
  return { ...body.result, category: body.result.category ?? '' }
}

/** Sends a (shrunk) photo to the farm's photo reader and returns what it read, for the farmer to check. */
export async function readPhoto<T = ReceiptReading | FieldMapReading>(mode: 'receipt' | 'fieldmap', farmId: string, file: File, extra: Record<string, unknown> = {}): Promise<T> {
  const blob = await shrink(file)
  const { data, error } = await supabase.functions.invoke<{ result: T; error?: string }>('read-photo', {
    body: { ...extra, mode, farmId, image: await toBase64(blob), mediaType: 'image/jpeg' },
  })
  if (error) {
    // The reader sends a readable reason in its reply.
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null) as { error?: string } | null
      throw new Error(body?.error ?? error.message)
    }
    throw error
  }
  if (!data?.result) throw new Error(data?.error ?? 'No answer')
  return data.result
}

/** A photo as a data URL (shrunk), e.g. to lay an old map over the satellite view. */
export async function photoDataUrl(file: File): Promise<string> {
  const blob = await shrink(file)
  return `data:image/jpeg;base64,${await toBase64(blob)}`
}

/** Asks the app's Worker what is wrong with a plant in a photo (any farm member, daily limit per farm). */
export async function readPlantPhoto(farmId: string, blob: Blob, info: { crop: string; stage: string; month: string; lang: 'en' | 'af' }): Promise<import('./aiPlant').PlantReading> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Please sign in')
  logUsage(farmId, 'plant-check', 'scan')
  const res = await fetch('/api/read-photo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ ...info, mode: 'disease', farmId, image: await toBase64(blob), mediaType: 'image/jpeg' }),
  })
  const body = await res.json().catch(() => null) as { result?: import('./aiPlant').PlantReading; error?: string } | null
  if (!res.ok || !body?.result) throw Object.assign(new Error(body?.error ?? `Reader error ${res.status}`), { status: res.status })
  return body.result
}
