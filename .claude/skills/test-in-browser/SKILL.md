---
name: test-in-browser
description: Use to check a FarmPlans screen in a real phone-sized (or computer-sized) browser with Playwright before publishing, taking screenshots. The build machine cannot reach supabase.co, so Supabase calls are mocked by shots.cjs in this folder with the made-up Reference farm (reference-farm.json; REF=0 for the old Spitskop fixtures).
---

# Browser test

## Quick way: the ready-made script
`shots.cjs` (this folder) logs in as Nicholas (owner of Spitskop), mocks every Supabase call with `fixtures.json`
(the real Spitskop farm and its 39 fields with outlines, plus 5 animal groups, 4 jobs, a lambing and a shearing plan)
and takes screenshots.

1. `npm run build`, then start `npx vite preview --port 4192` in the background.
2. `cd` to the scratch folder (screenshots are written to the current folder, never into the repo), then:
   `node /home/user/farm-app/.claude/skills/test-in-browser/shots.cjs "/path|name|mode" ...`
   Each argument is `page|screenshot name|mode`. Modes:
   - (none) screenshot of the screen; `full`: whole page
   - `animals`: just the "Animals here" card (use with `/land/field/<id>`)
   - `pick`, `dots`, `cut`: map tests (computer size; pick Land 7 in the side panel, edit outline, fewer/remove dots, cut out an area and log what is saved)
   - `zoom`: map at several zoom levels; `home`: Home with Completed jobs and the 🧾 sheet
   - `receipt`: Quick receipt with a pretend reply from `/api/read-photo` (uses `sample-receipt.png`)
   - `date`: fills the first date box and checks it shows day first; `df`: Settings → Date format
   - `tour`: clicks through the welcome tour and prints each slide title
   - `survey`: the in-app questionnaire; `slow`: very slow signal (checks the saved data opens fast)
3. Settings by environment variable: `VW`/`VH` (size, default 390x844 phone; use 1440x900 for computer),
   `DSF` (1 for checks only you look at, 2 for pictures Nicholas sees), `WAIT` (ms after loading),
   `ADMIN=1` (app admin: sees Feedback), `TOUR=new` (never saw the tour) or `TOUR=old` (saw the first tour).
   Add `?af` to a path for Afrikaans.
4. Add a new mode in `shots.cjs` when a feature needs clicking through; add rows to the `T` table (or to
   `fixtures.json`) when a screen needs data. Commit improvements to the script so the next session has them.
5. Look at the screenshots and fix anything cut off, overlapping or in the wrong language. Stop the preview server.

## By hand
Use Playwright (`require('playwright')`, `chromium.launch()`; on a laptop `npx playwright install chromium` once),
mock with `page.route(/supabase\.co/, ...)` like `shots.cjs` does. Check in English and Afrikaans, as owner and as worker
(workers must not see money screens). To check real data, use the Supabase SQL tools instead.

## Notes
- The project is an ES module package: helper scripts that use `require` must end in `.cjs`.
- `/api/*` (the Cloudflare Worker) does not run under `vite preview`; mock it with `page.route('**/api/...')`.
  The Worker itself is tested as described in the `add-cloudflare-api` skill.
