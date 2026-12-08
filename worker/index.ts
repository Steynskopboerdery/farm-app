// The app's Cloudflare Worker. Serves the built app (dist/) and one extra address:
//   POST /api/read-photo  reads a receipt photo with Cloudflare Workers AI (free daily allowance, no API key).
// Only farm owners may use it, and each farm has a daily limit (Supabase function use_ai_scan counts and checks both).
import { cleanReceipt, DAILY_AI_LIMIT, extractJson, RECEIPT_MODELS, receiptPrompt, type AiCategory } from '../src/lib/aiReceipt'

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
  let body: { mode?: string; farmId?: string; image?: string; mediaType?: string; categories?: AiCategory[] }
  try { body = await req.json() } catch { return json({ error: 'Bad request' }, 400) }
  const { mode, farmId, image, mediaType } = body
  if (mode !== 'receipt') return json({ error: 'Unknown mode' }, 400)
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
  if (!used) return json({ error: 'Only the farm owner can use the photo reader' }, 403)
  if (used > DAILY_AI_LIMIT) return json({ error: `The daily limit of ${DAILY_AI_LIMIT} photo readings for this farm is reached. Try again tomorrow.` }, 429)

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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname === '/api/read-photo') {
      try { return await readPhoto(req, env) } catch (e) { return json({ error: String(e) }, 500) }
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404)
    return env.ASSETS.fetch(req)
  },
}
