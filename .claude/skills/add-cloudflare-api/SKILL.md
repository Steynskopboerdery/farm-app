---
name: add-cloudflare-api
description: Use when FarmPlans needs server code or AI, e.g. reading photos (receipts, plant disease, maps) with Cloudflare Workers AI, or anything that must keep a key or a check away from the browser. Covers adding an /api/* address to the app's Cloudflare Worker, the owner check and daily limit, and testing it safely before publishing.
---

# Add an /api address to the Cloudflare Worker

The live app is a Cloudflare Worker: `wrangler.jsonc` serves `dist/` (the app) and runs `worker/index.ts` first for
`/api/*` (`assets.run_worker_first`). Bindings: `AI` (Cloudflare Workers AI, no key needed), `ASSETS`, and the public
`SUPABASE_URL` / `SUPABASE_KEY` (publishable key, not a secret). Example: `POST /api/read-photo` (receipts).

## Rules
- **Assume anyone can read the app's code.** All protection is in the Worker or the database, never in the browser.
- **Check who is asking** with the person's login: forward their `Authorization: Bearer <token>` to a Supabase
  function (see `use_ai_scan` in `supabase/migrations/20261208090000_ai_usage.sql`, which checks `private.is_owner`
  and counts). No service_role key in the Worker.
- **Daily limit per farm** for anything that costs (AI): count in `ai_usage` via `use_ai_scan(farm, mode)`, refuse
  with 429 above the limit (`DAILY_AI_LIMIT` in `src/lib/aiReceipt.ts`). Add a new `mode` to the table's check list
  with a migration (`add-database-change`).
- **Free first.** Workers AI has a free daily allowance (10,000 neurons/day for the whole account); past it costs
  about $0.011 per 1,000 neurons on Workers Paid. Ask Nicholas before anything that can charge (paid plans, crop.health,
  Plantix, a paid Claude/Gemini key).
- **Try more than one model** (list, best first) and **clean the answer**: models wrap JSON in text and invent values.
  Put the prompt and cleaning in a plain file in `src/lib/` (no browser or Worker APIs) with vitest tests, like
  `src/lib/aiReceipt.ts`. Never report "high" confidence from a small model.
- **Keep a fallback** in the app (another reader, or doing it on the phone) so a failure never blocks the farmer.
- Never send personal details to outside services; photos go only to Cloudflare's AI inside the account.

## Steps
1. Add the route in `worker/index.ts` (keep `/api/*` 404 for unknown paths; everything else goes to `env.ASSETS`).
2. Shared logic and tests in `src/lib/<name>.ts` + `.test.ts` (`worker/` is type-checked with the app: `npx tsc -b`).
3. **Check Cloudflare accepts it before pushing** (a bad config takes the whole app down):
   `npx -y wrangler@4 deploy --dry-run --outdir <scratch>/wr` (lists the bindings; deploys nothing).
4. **Run the bundled Worker with pretend AI and database** (copy this into `<scratch>/wr/t.mjs`, `node t.mjs`):
   ```js
   import w from './index.js'
   let used = 1
   globalThis.fetch = async () => new Response(JSON.stringify(used))          // pretend use_ai_scan
   const env = { SUPABASE_URL: 'https://x', SUPABASE_KEY: 'k', ASSETS: { fetch: async () => new Response('app') },
     AI: { run: async (model) => ({ response: '{"supplier":"Nexus"}' }) } }
   const req = (body, auth = 'Bearer t') => new Request('https://a/api/read-photo', { method: 'POST', headers: { Authorization: auth }, body: JSON.stringify(body) })
   // check: owner gets 200; no login 401; used = 0 → 403; used = 61 → 429; a model that throws → next model; /map → app
   ```
5. In the app, call it with `fetch('/api/...', { headers: { Authorization: 'Bearer ' + session.access_token } })`
   (see `readReceiptCloudflare` in `src/lib/readPhoto.ts`). `vite preview` does not run the Worker: in browser tests
   mock it with `page.route('**/api/...')` (`test-in-browser`, mode `receipt`).
6. Publish (`publish-farm-app`), then check the Cloudflare build result on the commit. Real AI answers can only be
   checked on the live app: ask Nicholas to try one photo and tell you what it read.
