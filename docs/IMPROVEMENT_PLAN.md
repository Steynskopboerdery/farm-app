# FarmPlans improvement plan (Nicholas's questionnaire, 7 Dec 2026)

## What Nicholas said
- **Uses most:** Map & fields, Animals & grazing, Money. Other users today: only Wessel (owner).
- **Frustrations:** menu too big / hard to find things; map cluttered; too much typing; slow to open on poor signal.
- **Home screen:** photo banner, then weather and rain, then jobs to do. Jobs get a tick box; ticked jobs move to
  a "Completed jobs" list. The big "Add receipt" card becomes a small camera button on the photo banner.
  The "change banner photo" camera moves to Settings.
- **Menu:** groups with headings (Farm / Animals / Money (owners only) / People / More).
- **Map:** fill fields with their crop/grazing colour; hide names when zoomed out (show when they fit).
- **Less typing:** voice notes (phone's own speech-to-text, free) and templates (saved spray mixes, dosing recipes).
- **Signal:** the app is slow to open: make start-up faster and show saved data straight away.
- **New features wanted:** water points (boreholes, springs, dams, troughs, with checks), spray & fertiliser log
  per field with season totals, animal health diary (dosing, vaccinations, deaths, counts, next-dose reminders),
  stock-take of feed/diesel with low-stock warnings.

## In-app questionnaire for users
- Pops up every 5th time someone opens the app; Skip / ✕ at any time; never for Nicholas himself.
- 3 quick taps (~30 s): 1–5 stars "How useful is the app?", "What is hardest?" (finding things / the map / typing /
  slow-signal / other), optional comment. English and Afrikaans.
- Answers saved per person (user, farm, name, phone, date) so Nicholas can phone and follow up.
- Read them in the app (Menu → Feedback, owners: list per person with call / WhatsApp buttons) and as a download (CSV).

## Computer version (7 Dec)
Nicholas chose A + C: side menu everywhere on a computer (done), and the Map page as a big map with a side panel of jobs/fields/animals (done).

## Proposed order
1. In-app questionnaire + Feedback screen. ✅ Done 7 Dec.
2. ✅ 7 Dec: Home screen (banner camera receipt, weather/rain, jobs with tick → Completed jobs; banner photo in Settings).
3. Menu groups. ✅ Done 7 Dec (with the computer side menu).
4. ✅ 7 Dec: labels show the full name close up, just the number further out, nothing far out (`src/features/map/labels.ts`). Fields are already coloured by their crop (grey/green until crops are entered). Map colours by crop + labels that hide when zoomed out. (7 Dec: no demo crops: plantings have no "sample" flag and every report would need to skip them. Fields with no crop show grey; Nicholas enters real crops later.)
5. ✅ 7 Dec: Faster start-up: last-seen farm data saved on the phone (TanStack persist, `farm.cache` in localStorage, cleared on log out) so screens open at once and update in the background.
6. Voice notes and templates.
7. New features: water points, spray & fertiliser log, animal health diary, feed/diesel stock-take.

Noticed while taking screenshots: on Home the weather pill in the photo banner can stick out past the screen edge
when the weather text is long (page becomes wider than the phone). Fix with step 2.
