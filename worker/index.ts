// The app's Cloudflare Worker. Serves the built app (dist/) and one extra address:
//   POST /api/read-photo  reads a receipt photo (owners) or a sick plant photo (mode "disease", any farm member)
//                         with Cloudflare Workers AI (free daily allowance, no API key).
// Only farm owners may use it, and each farm has a daily limit (Supabase function use_ai_scan counts and checks both).
//   GET /api/dem/<tile>.tif  passes free Copernicus 30 m height tiles through (the store does not allow browsers itself).
//   GET /api/geology?lat&lng&scale  rock units at a point from Macrostrat (national geology maps).
// Both only reach those two public sources, for the farm geology and water layers.
import { cleanReceipt, DAILY_AI_LIMIT, extractJson, RECEIPT_MODELS, receiptPrompt, type AiCategory } from '../src/lib/aiReceipt'
import { cleanPlant, plantPrompt } from '../src/lib/aiPlant'

interface Env {
  AI: { run(model: string, input: unknown): Promise<{ response?: unknown } | unknown> }
  ASSETS: { fetch(req: Request): Promise<Response> }
  SUPABASE_URL: string
  SUPABASE_KEY: string // the public (publishable) key, the same one every browser gets
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

async function readPhoto(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)
  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return json({ error: 'Please sign in' }, 401)
  let body: { mode?: string; farmId?: string; image?: string; mediaType?: string; categories?: AiCategory[]; crop?: string; stage?: string; month?: string; lang?: string }
  try { body = await req.json() } catch { return json({ error: 'Bad request' }, 400) }
  const { mode, farmId, image, mediaType } = body
  if (mode !== 'receipt' && mode !== 'disease') return json({ error: 'Unknown mode' }, 400)
  if (typeof farmId !== 'string' || !/^[0-9a-f-]{36}$/i.test(farmId)) return json({ error: 'Unknown farm' }, 400)
  if (typeof image !== 'string' || image.length < 100 || image.length > 8_000_000) return json({ error: 'Photo missing or too large' }, 400)
  const type = mediaType === 'image/png' ? 'image/png' : 'image/jpeg'
  const cats = (Array.isArray(body.categories) ? body.categories : []).filter((c) => typeof c?.key === 'string').slice(0, 200)

  // Owner check and daily count in one go (row level security style check inside the database function).
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/use_ai_scan`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_KEY, Authorization: auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_farm: farmId, p_mode: mode }),
  })
  if (!r.ok) return json({ error: 'Please sign in again' }, 401)
  const used = Number(await r.json())
  if (!used) return json({ error: mode === 'disease' ? 'Only people on this farm can check plant photos' : 'Only the farm owner can use the photo reader' }, 403)
  if (used > DAILY_AI_LIMIT) return json({ error: `The daily limit of ${DAILY_AI_LIMIT} photo readings for this farm is reached. Try again tomorrow.` }, 429)

  if (mode === 'disease') {
    const t = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
    const prompt = plantPrompt(t(body.crop, 30), t(body.stage, 40), t(body.month, 20), body.lang === 'af' ? 'af' : 'en')
    const problems: string[] = []
    for (const model of RECEIPT_MODELS) {
      try {
        const out = await env.AI.run(model, {
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: `data:${type};base64,${image}` } }] }],
          max_tokens: 1500, temperature: 0.2,
        }) as { response?: unknown }
        return json({ result: cleanPlant(extractJson(out?.response ?? out)), model })
      } catch (e) { problems.push(`${model}: ${String(e).slice(0, 200)}`) }
    }
    return json({ error: 'The photo could not be read', detail: problems }, 502)
  }
  const prompt = receiptPrompt(cats)
  const problems: string[] = []
  for (const model of RECEIPT_MODELS) {
    try {
      const out = await env.AI.run(model, {
        messages: [{ role: 'user', content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${type};base64,${image}` } },
        ] }],
        max_tokens: 2500,
        temperature: 0,
      }) as { response?: unknown }
      const result = cleanReceipt(extractJson(out?.response ?? out), cats.map((c) => c.key))
      return json({ result, model })
    } catch (e) {
      problems.push(`${model}: ${String(e).slice(0, 200)}`)
    }
  }
  return json({ error: 'The photo could not be read', detail: problems }, 502)
}

const DEM_FILE = /^\/api\/dem\/(Copernicus_DSM_COG_10_[NS]\d{2}_00_[EW]\d{3}_00_DEM)\.tif$/

async function dem(req: Request, name: string): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'Use GET' }, 405)
  const headers: Record<string, string> = {}
  const range = req.headers.get('Range')
  if (range) headers.Range = range
  const r = await fetch(`https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`, { method: req.method, headers, cf: { cacheTtl: 604800, cacheEverything: true } } as RequestInit)
  const out = new Headers({ 'Cache-Control': 'public, max-age=604800', 'Accept-Ranges': 'bytes' })
  for (const k of ['Content-Type', 'Content-Length', 'Content-Range', 'ETag', 'Last-Modified']) { const v = r.headers.get(k); if (v) out.set(k, v) }
  return new Response(r.body, { status: r.status, headers: out })
}

async function geology(url: URL): Promise<Response> {
  const lat = Number(url.searchParams.get('lat')), lng = Number(url.searchParams.get('lng'))
  const scale = url.searchParams.get('scale') ?? 'small'
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !['tiny', 'small', 'medium', 'large'].includes(scale)) return json({ error: 'Bad point' }, 400)
  const r = await fetch(`https://macrostrat.org/api/v2/geologic_units/map?lat=${lat}&lng=${lng}&scale=${scale}&format=geojson_bare`, { headers: { Accept: 'application/json' } })
  if (!r.ok) return json({ error: `Geology map not available (${r.status})` }, 502)
  return new Response(r.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' } })
}


// A level sensor sends its reading: GET /api/water-reading?key=...&level=65 or POST {"key","level","reading"}.
// No login: the key belongs to one water point and the database function checks it (one reading a minute).
async function waterReading(req: Request, url: URL, env: Env): Promise<Response> {
  let key: unknown, level: unknown, reading: unknown
  if (req.method === 'POST') {
    try { ({ key, level, reading } = await req.json() as Record<string, unknown>) } catch { return json({ ok: false, error: 'Bad request' }, 400) }
  } else if (req.method === 'GET') {
    key = url.searchParams.get('key'); level = url.searchParams.get('level'); reading = url.searchParams.get('reading')
  } else return json({ ok: false, error: 'Use GET or POST' }, 405)
  const num = (v: unknown) => (v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : NaN)
  const lvl = num(level), rd = num(reading)
  if (typeof key !== 'string' || !/^[0-9a-f]{24,64}$/i.test(key)) return json({ ok: false, error: 'bad-key' }, 403)
  if (Number.isNaN(lvl) || Number.isNaN(rd)) return json({ ok: false, error: 'Level and reading must be numbers' }, 400)
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/water_sensor_reading`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: key, p_level_pct: lvl, p_reading: rd }),
  })
  if (!r.ok) return json({ ok: false, error: 'Could not save' }, 502)
  const out = await r.json() as { ok: boolean; error?: string }
  return json(out, out.ok ? 200 : out.error === 'too-often' ? 429 : out.error === 'bad-key' ? 403 : 400)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname === '/api/read-photo') {
      try { return await readPhoto(req, env) } catch (e) { return json({ error: String(e) }, 500) }
    }
    const demName = url.pathname.match(DEM_FILE)?.[1]
    if (demName) { try { return await dem(req, demName) } catch (e) { return json({ error: String(e) }, 502) } }
    if (url.pathname === '/api/water-reading') { try { return await waterReading(req, url, env) } catch (e) { return json({ ok: false, error: String(e) }, 500) } }
    if (url.pathname === '/api/geology') { try { return await geology(url) } catch (e) { return json({ error: String(e) }, 502) } }
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404)
    return env.ASSETS.fetch(req)
  },
}
