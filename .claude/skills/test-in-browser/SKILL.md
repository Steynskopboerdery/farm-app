---
name: test-in-browser
description: Use to check a FarmPlans screen in a real phone-sized browser (Playwright) before publishing, taking screenshots. The build machine cannot reach supabase.co, so Supabase calls are mocked.
---

# Browser test

1. `npm run build`, then start `npx vite preview --port 4192` in the background.
2. Use Playwright (already installed in the cloud session: `require('playwright')`, `chromium.launch()`; on a laptop run `npx playwright install chromium` once).
3. Open a phone-sized page, e.g. 390x844, and **mock the Supabase calls** with `page.route('**/*.supabase.co/**', ...)`: return a logged-in session, an owner membership for the Spitskop farm, and just the rows the screen needs. (The build machine cannot reach supabase.co. To check real data, use the Supabase SQL tools instead.)
4. Click through the feature, in English and in Afrikaans, as an owner and as a worker (workers must not see money screens).
5. Take screenshots (deviceScaleFactor 2 for ones Nicholas will see), look at them, and fix anything cut off, overlapping or in the wrong language.
6. Stop the preview server. Keep test scripts and screenshots outside the repo (scratch folder), not committed.
