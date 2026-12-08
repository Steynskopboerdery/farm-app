---
name: publish-farm-app
description: Use when work on the FarmPlans app is finished and ready to go live. Runs the checks, pushes to main, updates the project notes and explains the result to Nicholas in plain language.
---

# Publish FarmPlans

Nicholas has said: publish finished and tested work without asking first. Batch changes into sensible pushes.

## Steps
1. Run the checks from the project folder. All three must pass:
   - `npx tsc -b`
   - `npx vitest run`
   - `npm run build`
2. If anything fails, fix it first. Never skip, disable or delete a test to get a pass. Say plainly if something could not be fixed.
3. Add one short line to `docs/PROJECT_NOTES.md` under "What is built" (or "What did not work" / "Open / next"). Keep the notes short; update the status date and the test count if it changed.
4. Commit with a clear message, then push to `main` (the Cloudflare build starts by itself, about 2 minutes). If working on another branch, use the branch the session names, and only push to `main` when Nicholas's rules above allow it.
5. **Check it went live.** About 2 minutes after the push, look at Cloudflare's build result on the commit:
   `gh api repos/Steynskopboerdery/farm-app/commits/$(git rev-parse HEAD)/check-runs --jq '.check_runs[] | "\(.name): \(.status) \(.conclusion)"'`
   It must say `completed success`. If it failed, the live app still runs the previous version: fix and push again.
   This machine cannot open the live site, so this is the way to check. If Nicholas says he can't see a change,
   check this first, then tell him to reload (Ctrl+Shift+R on a computer; close and reopen the app on a phone).
6. **New feature people should know about?** Add a slide to the welcome tour (`src/components/WelcomeTour.tsx`,
   words in `i18n-nav.ts`), mark it `since: N` and raise `TOUR_VERSION` to N. Everyone who saw the older tour then
   gets only the new slides as "What's new" once; new people get the whole tour.
7. Tell Nicholas, in plain language: what changed, what he will see in the app, that it appears in about 2 minutes at https://farm-app.nbsteyn.workers.dev, and anything he must do himself (for example a bank test).

## Never
- Put passwords, keys or Web Push secrets in the repo (they live in Supabase Vault).
- Publish anything that costs money without asking first.
- Send Nicholas's email or personal details to outside services.
