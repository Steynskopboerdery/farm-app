---
name: add-app-feature
description: Use when adding or changing a screen or feature in the FarmPlans app (React + TypeScript). Covers the English and Afrikaans words, owner-only money screens and the project's standing rules.
---

# Add a feature to FarmPlans

Read `docs/PROJECT_NOTES.md` first. Features live in `src/features/<name>/`; shared helpers in `src/lib/`.

## Rules every feature follows
- **Two languages.** Every visible word needs English and Afrikaans. Words live in `src/lib/i18n*.ts`. Pattern (see `i18n-pay.ts`): `export const enXxx = {...}` and `export const afXxx: Record<keyof typeof enXxx, string> = {...}` (TypeScript then fails if an Afrikaans word is missing), spread into the main lists in `src/lib/i18n.tsx` (`...enXxx` and `...afXxx`). Use keys like `pay_title`. Use `useI18n()` in components.
- **Money is owners only**, in the screen AND the database (see `add-database-change`). Workers never see costs, pay, bank details or sales.
- **Phone first.** It is a mobile web app (PWA). Large tap targets, works on a small screen and offline where possible (saves go through the offline queue in `src/lib/outbox.ts`).
- **Nothing that costs money.** No paid APIs or services without asking. Receipts are read by Cloudflare Workers AI
  (free daily allowance, see `add-cloudflare-api`), with reading on the phone (tesseract.js) as the fallback.
- **Dates:** never `<input type="date">` (browsers show American month-first). Use `<DateInput>` from
  `src/components/DateInput.tsx`; same props, shows 31/03/2027 (or the Settings → Date format choice).
- **Note boxes:** use `<VoiceTextarea>` from `src/components/VoiceTextarea.tsx` instead of `<textarea>`, so people
  can tap 🎤 and speak (free phone speech-to-text, English or Afrikaans).
- **Computer screens too:** from 1024 px wide there is a side menu (`src/components/Sidebar.tsx`, groups in
  `src/lib/nav.ts`; new screens go in a group there and in the phone Menu automatically). Check both sizes.
- **Tell people:** a feature everyone should know about gets a welcome tour slide (see `publish-farm-app` step 6).
- **Plain words** in the app: Nicholas and the farm workers are not technical.
- Spitskop farm id: `b4671dee-d3d0-4f49-8724-7fd2d912beb6`.
- Add tests (`*.test.ts`, vitest) for any calculation (money, dates, areas).

Finish with `publish-farm-app`; check the screen with `test-in-browser`.
