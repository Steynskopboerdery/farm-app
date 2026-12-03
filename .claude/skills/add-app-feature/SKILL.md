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
- **Nothing that costs money.** No paid APIs or services without asking. Receipts/maps are read free on the phone (tesseract.js).
- **Plain words** in the app: Nicholas and the farm workers are not technical.
- Spitskop farm id: `b4671dee-d3d0-4f49-8724-7fd2d912beb6`.
- Add tests (`*.test.ts`, vitest) for any calculation (money, dates, areas).

Finish with `publish-farm-app`; check the screen with `test-in-browser`.
