# FarmPlans: project notes (status as of 3 December 2026)

Read this when starting new work, to know what exists, what was tried and what is still open.
Keep it short and up to date: add a line when something is built, fixed or decided.

## The basics
- **What:** FarmPlans, a mobile web app (PWA) for running a farm. Built for Spitskop (Nicholas Steyn's farm near
  Swellendam / Malgas), but any farm can sign up and set itself up.
- **Live:** https://farm-app.nbsteyn.workers.dev (Cloudflare Workers; every push to `main` rebuilds it, about 2 minutes).
- **Code:** GitHub `Steynskopboerdery/farm-app`. React + TypeScript + Vite, TanStack Query, Leaflet maps,
  @react-pdf for PDFs, tesseract.js for reading photos on the phone, pdfjs-dist for PDFs. English and Afrikaans
  everywhere (`src/lib/i18n*.ts`: every new word needs both languages).
- **Database:** Supabase project `eozzivvksyhuhwidoobj` (Postgres + auth + storage + edge functions).
  Migrations in `supabase/migrations/` are all applied. Row level security everywhere: helper functions
  `private.is_member(farm_id)` / `private.is_owner(farm_id)`; money tables are owners only.
- **Spitskop farm id:** `b4671dee-d3d0-4f49-8724-7fd2d912beb6`.
- **Handover Notes:** separate Supabase project `xbkylewfgyrcheurhaxs`, table `handover_notes` (project, from_side
  must be `chat` or `claude_code`, note_type, title, body, status, reply). Used to pass tasks between chats.
- **Checks before publishing:** `npx tsc -b`, `npx vitest run` (188 tests), `npm run build`. Browser tests are
  done with Playwright against `npx vite preview --port 4192`, with Supabase calls mocked (the build machine
  cannot reach supabase.co directly; the database can be reached through the Supabase tools).

## Nicholas's rules
- He is not a developer: plain language, short steps.
- **Nothing that costs money** without asking. He chose not to pay for the Claude (Anthropic) API.
- **Workers must never see money or bank details.** Money screens are owner-only (UI and database).
- Do what he asks without asking again; publish when finished and tested.
- Never send his email or personal details to outside services; never put passwords or keys in the repo.

## People and logins (passwords are not kept here: ask Nicholas)
- Nicholas: owner of Spitskop.
- Wessel (his dad): **owner** on Spitskop (changed from worker on 25 Nov 2026; new password given to Nicholas).
- Pieter and Hermi: test owners sharing a farm called "Môreson" (set up through the first-time wizard).
- Demo logins: an owner and a worker on a separate "Demo farm" with sample data.

## What is built (all live)
- **Farm setup:** first-time wizard (name, map location, crops/animals), one-time welcome tour, farm switcher,
  log out / switch user, owner "worker preview", per-worker "can see" areas.
- **Land:** fields and camps with outlines drawn on the satellite map; each field set as crop or grazing
  (pasture type, animals on it, also stubble grazing on crop fields); records can move to another field;
  sorted by number. Old paper map: photo lined up on the map by 3 points, names and sizes read off it on the phone.
  Spitskop has 39 fields loaded from the paper farm map (491.9 ha). **All 39 have outlines (3 Dec 2026)**, traced from a
  photo of the paper map lined up on the Esri satellite photo (Nicholas placed it, then fitted to satellite edges;
  `boundary_source = 'import'`). Accurate to roughly 5–15 m; Nicholas is fine-tuning them on the app. Sizes in the app
  are still the paper-map numbers. Traced 25–29 come out 10–30% smaller than the paper; 15 and 16 are drawn as thin
  strips (≈2 ha and 1 ha) though the list says 6.4 ha each.
- **Map layers (Map → Layers):** geology, drainage, wet valley floors, ridges, 10 m contours, high/low points,
  field numbers and 5 groundwater targets for Spitskop (table `map_layers`, per farm).
  **Redone 8 Dec 2026 over the drawn field outlines**: the November layers sat about 3.6 km south and 0.9 km west
  (made from the paper-map position). Contours, drainage, wet floors, ridges, high/low points and the 5 targets were
  recomputed from Copernicus 30 m elevation; field numbers now sit at the centre of each outline; geology kept
  (it was already in true position). Old copies kept hidden in `map_layers` as `old_nov_*` (deleted_at set).
- **Crops, livestock, grazing, rain, vehicles/diesel, map pins, inventory, team (staff, shifts, leave, documents,
  work diary, chat), tasks, push reminders, offline queue.**
- **Money (owners):** costs, invoices and sales, debtors, yearly budget and cash flow, reports, what-if crop mix,
  livestock outlook, season scorecard, price and weather alerts, exports for the accountant.
- **Quick receipt (25 Nov):** button under the farm banner on Home. Photo or PDF → each line read and sorted into
  a division and category (crops, livestock, vehicles, infrastructure, labour, general, income) → review screen
  (unsure lines in orange) → save. Expenses become cost lines (VAT shared per line); wool/animal/crop payouts
  become sales (Sales → Money received). Own categories (+ Add new category; rename/delete in Settings).
  Learns corrections per supplier and item (table `category_rules`). Original slip saved in storage.
- **Payroll (3 Dec):** Menu → Payroll. Pay per day/hour/month, rate, UIF and bank account per person (`staff_pay`).
  Pay runs take days/hours from the work diary; UIF 1% + 1% to the ceiling; **PAYE typed in by hand** (warning
  when yearly pay is above the tax threshold). Payslips PDF. Finalising books wages + farm UIF under Costs → Labour.
- **Bank (3 Dec):** Menu → Bank. Payment files (CSV) for wages and suppliers, uploaded in the bank's own business
  banking and approved there with the PIN. Bank statement CSV import, matched to receipts, costs and wages.
  Nicholas's banks: Capitec, FNB, ABSA, Nedbank; 1 to 20 people on the payroll.
- **Added 8 Dec 2026 (details in the dated lines below):** Water section (points, pipes, valve notes, levels, sensor
  readings slot, "will water flow?" check; also a layer on the main map); record templates and 💉 doses due; store
  stock-take and season spray totals; soil tests with N/P/K/lime starting points; plant checks from a photo; trace field
  outlines from the satellite (all or one field); WhatsApp invites; usage tracking; spray conditions filled in by
  themselves (forecast for today, saved hourly weather for the last 2 days); wide computer layout with form boxes side
  by side; snapping to other outlines off on the Map. "What's new" tour version 6 lists these for existing users.
- **Desk study maps (22 Nov, farm map redone 8 Dec):** `maps/` folder: regional geology and Spitskop farm map (PNG + HTML; the farm HTML needs internet for the satellite photo).

- **Skills (3 Dec):** `.claude/skills/` holds six saved routines for Claude (publish, database change, new feature, browser test, loading farm data, handover notes). They work in cloud chats and on a laptop after cloning the repo.

- **Cloud environment (3 Dec):** personal environment "farm-app" allows server.arcgisonline.com (satellite tiles) for map work.

## What did not work, and what was done instead
- **Claude photo reader (receipts, old maps):** needs a paid API key, which Nicholas declined. So receipts and maps
  are read **free on the phone** (tesseract.js, files served from `/tesseract`). The edge function `read-photo` is
  still there and is used automatically if a key (`ANTHROPIC_API_KEY`) is ever added. Phone reading is good on
  clear printed slips, weaker on crumpled or handwritten ones.
- **Linking the app straight to a bank:** not possible for free (the big SA banks only do this for corporates by
  contract; services like Stitch cost money). Instead: payment files + statement import.
- **Bank payment file layouts:** banks don't publish them and the pages describing them could not be opened from
  the build machine. ABSA's layout is from a published payroll vendor guide; FNB, Nedbank and Capitec start with a
  plain layout, editable under Bank → File layout. **Open: test each bank with one small payment first.**
- **Fault lines for the geology study:** not in the free data. Check Council for Geoscience 1:250 000 sheets
  3420 Riversdale and 3419 Caledon.
- **Field positions for the map study:** were only about ±200 m and placed too far south; fixed 8 Dec 2026 using the drawn outlines.
- Bugs found and fixed while testing: a "new category" box nested inside another form (fixed); "Dohne ewe lick"
  sorted as buying sheep (breed names now count less); "Nett proceeds" on wool slips read as a line instead of the
  total (fixed); pay run defaulted to the current month early in a month (now last month until the 10th).

## Open / next
- Test the payment file at each bank with one small payment; adjust Bank → File layout if rejected
  (a screenshot of the bank's import screen is enough to set it).
- PAYE: if anyone earns above the threshold, use a payroll service for the tax figure (e.g. SimplePay).
- Nicholas to fine-tune the traced field outlines on the app (esp. 25–29, 15, 16, 2) and check 15/16 sizes on the paper list.
- Add the two boreholes, springs and dams as water pins (for the groundwater study).
- Nicholas said he has more recommendations to send.
- 7 Dec 2026: **Help us improve pop-up** built: every 5th app open (counted per person per device, once per app session), 3 steps (stars, hardest thing, comment + name + phone), ✕ / Not now at any time. Saved in `app_feedback` with name, phone, email, farm, role. Nicholas is the app admin (`private.app_admins`): he never gets the pop-up and reads all answers under Menu → Feedback (call / WhatsApp / email buttons, CSV download). Others can only add and read their own.
- 7 Dec 2026: Home also shows a yellow "Help make FarmPlans better" card to everyone who has not answered yet (✕ hides it on that phone). Push was not used: only Nicholas has phone notifications switched on.
- 7 Dec 2026: **Computer layout** (Nicholas chose mock-up "A + C"): at 1024 px and wider a green side menu with groups (`src/lib/nav.ts`, also used for the phone Menu, now grouped under headings) replaces the top bar and bottom bar; Home becomes two columns (jobs and alerts left; weather, numbers, plans right). On phones Home now goes banner, weather, jobs. Fixed the weather bubble pushing the phone page wider. Map page on a computer has a panel on the right (Fields with search, Jobs, Animals); clicking one zooms the map to it (`MapSidePanel.tsx`).
- 7 Dec 2026: Fixed "The app could not start: Failed to fetch dynamically imported module" after an update (old saved copy asking for replaced files). `src/lib/freshStart.ts`: the app now clears its old offline copy and reloads once by itself; the Reload button does the same.
- 7 Dec 2026: Home: jobs have tick boxes; ticked ones fold under "Completed jobs" (last 60 days, untick to reopen). The big receipt card is now a small 🧾 button on the banner (owners). Banner photo is chosen in Settings → Home screen photo (press-and-hold removed).
- 7 Dec 2026: **Faster opening:** the last-seen farm data is kept on the phone (`src/bootstrap.tsx`, key `farm.cache`, 7 days, only plain JSON data; cleared on log out) and the app no longer waits for the invite check when the farm list is saved. Tested: with every request taking 25 s, Home showed jobs within 4 s.
- 7 Dec 2026: Questionnaire with Nicholas done; answers and the build order are in `docs/IMPROVEMENT_PLAN.md`.
- 4 Dec 2026: Added the **Agent Office** (`.claude/agent-office/`), a cartoon office page showing what Claude Code is doing. Hooks in `.claude/settings.json` write `events.jsonl` (git-ignored). Start it on your own computer with `sh .claude/agent-office/serve.sh`, then open http://localhost:4173. With no events it runs a demo. It is not part of the farm app or the live site.
- 2026-12-07: Map outline editing: 'Remove dots' (tap a dot to delete it) and 'Fewer dots' (clears extra dots on straight edges; each tap clears more). Map fills the screen while editing on a computer. Voice notes (🎤) on note boxes. New tables: record_templates, water_points, water_checks, animal_events.next_due (screens to follow).
- 2026-12-07: Map: 'Cut out an area you cannot use' when editing an outline. Draws a hole (trees, vlei, rocks) in the field; hectares count only the usable land (src/features/map/holes.ts).
- 2026-12-07: Flocks/herds get a Tag or mark (livestock_groups.tag) and Description (notes). The field/camp 'Animals here' card shows tag, description, next lambing/calving window and next shearing, with '+ Plan lambing / shearing' links.
- 2026-12-07: Date boxes: all 33 native date inputs replaced by components/DateInput (shows 31/03/2027 instead of the browser's American order; tap opens the normal calendar). Settings → Date format: 31/03/2027, 31 Mar 2027 or 2027-03-31 (saved per device, lib/dateFormat.ts).
- 2026-12-08: Receipt reader on Cloudflare Workers AI (free allowance): worker/index.ts serves /api/read-photo (wrangler.jsonc: main, ai binding, run_worker_first /api/*). Models llama-4-scout then mistral-small-3.1 as backup; output cleaned in src/lib/aiReceipt.ts. Owners only + 60 readings/farm/day via public.use_ai_scan() and table ai_usage (also for tier limits later). App tries Cloudflare, then the old Supabase read-photo (Claude key, if set), then reading on the phone.
- 2026-12-08: Hanekom family farms: 'Hanekom' farm renamed Uitvlug (has field Bakenkamp), Kruispad added, Sandvlei kept; owner invites for Melt and Van Eden Hanekom on all three; shared demo login removed from them.
- 2026-12-08: Welcome tour updated (TOUR_VERSION 2): new slides for Home jobs, 🎤 voice notes, fixing outlines, receipt photos, Settings. People who saw the old tour get only the new slides as "What's new"; Menu shows the full tour. Raise TOUR_VERSION and mark slides with since when adding features.
- 2026-12-08: Crop health from satellite on every field/camp page (CropHealthCard): free Sentinel-2 L2A pictures read on the phone from AWS open data (sentinel-cogs, no key; src/lib/sentinel.ts, geotiff), only the field's pixels. Newest picture with <10% cloud over the field, or the clearest on/before a chosen date. Greenness (NDVI) map, NDRE, 3 zones (thirds of the field), nitrogen per zone from a planned rate ±10/20/30%, with agronomist warning. Tested on real Spitskop pictures (7 Dec stubble, 20 Sep Land 7 green). Tour v3 slide. Not yet: saved history per field, map layer, exporting zones as a sprayer prescription file.
- 2026-12-08: Sales-style overview of the app: `docs/farmplans-pitch.html` (also published as a private Claude page Nicholas can share).
- 2026-12-08: **Geology and water layers for any farm:** Map → Layers → 💧 Make geology and water layers (owners). Runs on the phone (`src/lib/terrain/`: grid.ts maths, study.ts layers and ranked groundwater spots with English + Afrikaans reasons, makeLayers.ts fetch + save). Heights: Copernicus 30 m through the Worker `/api/dem/<tile>.tif` (the store has no browser CORS); rocks: Macrostrat through `/api/geology` (could not be tested from the build machine; if it finds nothing the other layers are still made and existing geology is kept). Previous layers kept hidden as `prev_<key>`. Tested on Spitskop's real fields: same result as the hand-made study, ~2.5 s. Tour v4 adds an owner slide.
- 2026-12-08: **Water section** (Menu → Water, `src/features/water/`): own map with boreholes, windpumps, springs, dams, JoJo tanks, reservoirs, troughs, taps, valves (pipe switches, with a "How it works" note for junctions) and pumps; pipes drawn on the map (main/branch/irrigation/overflow, size, material, from/to). Storage shows level bars and total litres; record checks (state, % full). Sensor slot per point (kind + name) for later automatic readings (`water_checks.source` = sensor). ⛰️ "Will water flow?" height check along a pipe or a drawn route: side view from the 30 m satellite heights, tank stand/outlet heights, verdict (runs by itself + bar / hump in the way / needs a pump), plus phone GPS heights at both ends. Migration `20261208120000_water_network.sql` (new water_pipes table, more water_points kinds and columns). Tour v5. Not yet: water points on the main map's layers, an address for sensors to send readings.
- 2026-12-08: Database change `20261209090000_farm_tools.sql` (applied): soil_tests, plant_checks + plant-photos bucket, usage_events + usage_summary() (app admin), water_points.sensor_token + water_sensor_reading() (anon, one reading a minute), inventory_movements.stock_take. Types added by hand to database.types.ts.
- 2026-12-08: **Record templates** (`components/TemplateBar.tsx`, `lib/templates.ts`): on new spray / fertiliser records and on dosing / vaccination events: tap a saved template to fill the form, "Save as template" keeps what is typed (dosing templates remember how many days until the next dose). **Doses due** on the Animals page (`livestock/DosesDue.tsx`, `calc/doses.ts`): newest dose per flock and product with a next-due date, late ones in red; next_due is now saved on the event (the Home job is still made too).
- 2026-12-08: **Stock-take** (Store → 📝 Stock-take, owners): type the counted amounts, see the differences, save them as corrections marked stock_take. **Season totals** (Store → 📊 Season totals): each spray / fertiliser product's total per season with the fields it went on and amount per ha (cost for owners). `calc/storeTotals.ts` with tests.
- 2026-12-08: **Usage tracking** (`lib/usage.ts`): every screen opened is logged to usage_events (screen name with ids stripped, once per 5 min per screen, not while an owner previews the worker view), plus actions: CSV exports, invoice PDFs, receipt scans. Summary for the app admin at the top of Menu → Feedback (7/30/90 days, per farm). Settings shows a short "About your data" note (POPIA).
- 2026-12-08: **Water on the main map:** Map → Layers → "Water: pipes, taps and tanks" (when the farm has any); tapping a point opens it on the Water page (`/water?point=<id>`). **Level sensors:** owners open a tank/dam on the Water page → 📡 Connect a level sensor → Make a sensor key; the sensor calls `GET /api/water-reading?key=…&level=65` (or POST JSON key/level/reading). Worker → `water_sensor_reading()`; one reading a minute, under 20% = low, 0 = dry. Tested in the database (wrong key and too-often refused); not yet with a real sensor.
- 2026-12-08: **Soil tests and fertiliser starting points** on every field page (`crops/SoilCard.tsx`, `calc/soilAdvice.ts` with tests): type in the lab results (pH, Bray-1 P, K, carbon, clay, more under a fold); the newest test gives N, P, K (kg/ha) and lime (t/ha) for the chosen crop and target yield. Less N after lucerne/pasture (−35) or lupins (−20), malting barley capped at 70 kg N, lime from how far pH (KCl) is below the crop target (wheat/oats 5.0, barley/canola 5.5), more on clay, max 4 t/ha. Crop and "last season" are guessed from the field's plantings. Shown as a rough starting point to check with the agronomist; the numbers are general Western Cape guide values, not from a lab's own tables.
- 2026-12-08: Fix: on the Water page, while drawing a pipe, taps on a water point or pipe now go to the drawing and snap onto it (30 px), so a pipe can start and end on a borehole/tank; the points at the two ends are filled in as From and To. Tested in the browser (JoJo → trough).
- 2026-12-08: **Plant checks (disease from a photo)**: Menu → Plant checks, or 🔍 on a field page (`features/plants/`). Up to 3 photos (shrunk), the field is found from the phone's GPS inside the outlines, crop and growth stage; the first photo goes to `/api/read-photo` mode "disease" (Workers AI, same free models as receipts; prompt and answer tidying in `lib/aiPlant.ts` with tests; tuned for Western Cape grain/canola problems; only types of action, no products or rates). Up to 3 causes with % sure, signs, what to check; the farmer picks one or types their own, how bad, notes; saved in plant_checks with photos in the plant-photos bucket. Any farm member may use it (`use_ai_scan` changed: 'disease' = members, receipts stay owners; migration `20261208150000_plant_check_ai.sql`), same daily limit per farm. Field page shows the field's checks. Tested in the browser with a pretend answer; the real AI answer is only seen on the live app. Not yet: plant checks as a map layer.
- 2026-12-08: Team invites: each open invite in Settings → Team has a 💬 WhatsApp button with a ready message (farm name, app address, the email to use, how the login link works), so owners such as the Hanekom family can add their own workers without help. Hanekom owners' invites (Uitvlug, Kruispad, Sandvlei) are still waiting for them to log in.
- 2026-12-08: Loaded Dad's farm knowledge (handover notes #7/#9/#16) into **Spitskop only**: 21 calendar tasks (soil samples after harvest, lime Jan/Feb, seed/fertiliser orders, planting canola → barley → wheat/oats with seed rates and the 15 May cut-off, top-dress, Flock A December mating, dosing 6 weeks before rams/lambing, shearing Feb + July, bulls in May for Feb–Apr calves, winter/summer lick, silage Sept, harvest mid-Oct, 6930 service with no date), 3 tractors (two 3130s, old loader), 4 buyers (SSK silos, Southern Oil, Bredasdorp abattoir, Swellendam auction), workers Yapi/Mornay/Wiseman, and 4 templates (top-dress 150 kg/ha, planting fertiliser, monthly lamb dose, ewe dose). Left open for Nicholas: which ewe group is Flock A, the existing September shearing plans (Dad says Feb + July), the 6930 service date, supplier contact details.
- 2026-12-08: **Trace fields from the satellite** (note #53): Fields → 🛰 Trace fields from the satellite (`/land/trace`, whole farm, tick which fields) or 🛰 on a field page (`/land/trace?field=<id>`, that field only; a field with no outline starts from a tap on the map). Owners only. Loads up to 4 nearly cloud-free Sentinel-2 pictures from the last 15 months, at least 40 days apart (`lib/satelliteStack.ts`, free, on the phone, ~5–20 MB), then for each field grows from its middle through pixels that look the same on every date (greenness + brightness) and walks around the result (`lib/calc/traceField.ts` with tests, `features/land/traceRun.ts`). The line may move up to 40 m and never into another field; **where no edge is seen it keeps the old line**. Each result shows Sure / Fairly sure / Not sure and "edge seen %"; Sure/Fairly sure ones that changed are ticked; save sets `boundary_source='auto'` (size in ha only if ticked), with Undo. Hand edits on the Map now set `boundary_source='manual'`, and the 23 outlines Nicholas fixed on 7 Dec were marked manual, so whole-farm tracing leaves them unticked. Tested on real pictures for all of Spitskop (7 Dec, 10 Oct, 31 Aug, 20 Jul 2026): edges against veld and drainage lines are found well; stubble next to stubble is invisible at 10 m, so many fields come out "Not sure" and keep their line. Thin strips (15, 16) come out jagged at 10 m.
- 2026-12-08: Full test round: tsc, 272 unit tests, build; every screen (45 routes, English + Afrikaans for the new ones) opened in the browser with no crashes or errors (shots.cjs now prints page errors per screen, has a `check` mode and a `flows` mode that saves a plant check, stock-take, soil test, uses a spray template and checks doses due, with LOGW=1 printing every write); water layer, pipe snap, plant check and satellite tracing (real pictures) pass; Cloudflare build of the latest main succeeded; database worker test (rolled back): workers cannot see other farms, pay, bank or costs, cannot move outlines or scan receipts, can add soil tests and plant checks. Not testable from the build machine: the live site itself (host blocked here), the real AI plant answer and a real level sensor.
- 2026-12-08: Menu tiles: no empty holes when a group has an odd number of tiles (a lone last tile stretches across); on computer screens 4 smaller tiles a row with the icon beside the name.
- 2026-12-08: Snapping off on the Map: drawing or editing a field/camp outline no longer jumps onto a neighbouring outline (Nicholas). On the Water page, pipes ignore field outlines but still snap onto water points and other pipes.
- 2026-12-08: Computer screens: pages use most of the width (up to 1600 px, small margin); pages that are a form (records, animals, receipt, plant check) stay 860 px. Fixed selected chips (e.g. Export period) being pale text on pale green after the plant-check styles.
- 2026-12-08: Forms on computer screens fill the width again but put boxes side by side (3 a row, also inside form panels such as spray conditions and a new invoice customer); notes, templates and choice buttons keep a whole row; Save buttons are normal size. Phones unchanged (one box a row).
- 2026-12-08: Spray conditions fill in by themselves for past sprays too: the server saves each farm's weather every hour (table `weather_log`, cron `farm-weather-log` at :07, notify mode `weather_log`, MET Norway, free). The spray form uses the forecast for today onwards and the saved weather for earlier times (weather_source 'logged'); clears auto-filled numbers if the date moves to a time with nothing saved. Saved weather starts 8 Dec 2026; older sprays are typed in. Gusts are often empty in MET Norway's data for this area.
- 2026-12-08: Weather log now keeps only the last 2 days (Nicholas: keep only what records need). The hourly cron deletes older hours first; each spray keeps its own copy of the conditions.
- 2026-12-08: "What's new" tour version 6 (EN/AF): templates and doses due, spray weather, plant check, soil tests (owners), satellite tracing (owners), stock-take (owners), WhatsApp invites (owners). Brochure `docs/farmplans-pitch.html` and its public Claude page updated: these moved out of "Coming soon"; only John Deere import, prescriptions, crop health history and live water levels (sensor test) remain there. Test script: `TOUR=old TOURV=5` shows the What's new for someone on version 5.
- 2026-12-08: **Crop health history** (was on the brochure's Coming soon): table `crop_health` (one row per field/camp per clear picture: average NDVI, cloud share; numbers only). `lib/greenness.ts` reads one window over all asked fields per picture, one reading per field a week (SPACING_DAYS 6), last 8 months. Field page → Crop health → Through the season: line chart (tap/hover a dot, table view, single odd haze readings left out of the line) and Fill in from the satellite; every crop health check is saved too. Map → Layers → 🌱 Crop greenness colours fields by the newest reading (last 60 days); owners: Update greenness for all fields (Spitskop: 40 fields, 1081 readings in ~3 min on the test machine). **Fixed:** some pictures in the free store say their numbers are shifted by 1000 but are not; the app now checks each picture's own numbers (`realOffset` in sentinel.ts), which also corrects crop health checks and satellite tracing (winter readings showed a false NDVI of 1.0). What's new tour version 7 adds a slide for it. Brochure updated.
- 2026-12-08: Map → Layers: the 🌱 Crop greenness row now always shows (greyed, with "tap Update greenness for all fields first") so it can be found before any readings are saved (Nicholas could not find it).
- 2026-12-08: Spitskop crop health history loaded: 1,122 readings for all 42 outlined fields (13 Apr – 7 Dec 2026), worked out on the build machine from the live outlines with the app's own code, saved to `crop_health`.
- 2026-12-08: Map greenness layer reworked (Nicholas: could not tap a field with it on; wanted weekly updates and zones, not one colour per field). It is now a 10 m picture of the newest clear satellite image drawn only inside the fields (`latestFarmPicture` in greenness.ts, image overlay that lets taps through, so the field info opens as normal). A small card switches between Greenness and **Weak spots** (each 10 m patch compared with the rest of its own field: weaker / about the same / stronger; 2-cell border strip ignored for trees and edges; grey = cloud). The card hides while a field is open; the field panel shows its latest greenness reading. Readings update themselves when the map is opened and the newest is a week old (tried at most once a day per phone). What's new version 8 repeats the greenness slide with the new wording. Brochure line updated. CSS fix: the computer position rule must come after the base `.green-card` rule.
