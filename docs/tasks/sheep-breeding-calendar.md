# Task: automatic sheep breeding calendar and recommended practice

Asked for by Nicholas on 19 Dec 2026 (voice chat). Build it, test it, then publish as usual.

## What he wants

When a farmer logs that the **ram goes in** with a flock (a breeding plan / joining start), the app
should fill in the flock's dates on the Tasks calendar and the Animals calendar by itself, plus
reminders for protein feed and dosing. It should also show as a **recommended practice** that other
farmers can switch on, switch off or edit, so it works as advice in the product, not just for Spitskop.

Use the numbers already in Settings (gestation days per species in `species_reference`, and the
joining period on the breeding plan) rather than fixed numbers. `breedingDates()` in
`src/lib/calc/livestock.ts` already works out the lambing window; build on that and on the existing
automatic tasks ("prepare for lambing", next dose) and `useAutoTaskWhen`.

## Source: Dad's interview (handover notes farm-notes #9)

- Ewes are dosed about **4 to 6 weeks before the rams go in**, and again **6 weeks before lambing**.
- In a **very wet winter** they are also dosed during the winter months.
- **Lambs are dosed every month from birth until 6 months old**, then an injectable (e.g. ivermectin).
- Feeding: **extra protein while the ram is in**, and **just before lambing**; a protein- and
  carbohydrate-rich diet **while lambs are suckling**.
- Nicholas: the ram stays in about **27 to 30 days** (one to two heat cycles); pregnancy is about
  **5 months** (147 to 150 days for sheep).

## Dates to create from "ram in" (all editable, all from settings)

| When | Task |
|---|---|
| ram in minus ~6 weeks | Dose ewes before joining (if not already logged) |
| ram in minus ~2 weeks, to ram out | Protein feed: flushing before and during joining |
| ram in + joining days (default 27–30) | Take ram out |
| ram in + ~60 days | Pregnancy scan (suggestion) |
| lambing start minus 6 weeks | Dose ewes before lambing |
| lambing start minus 6 weeks, to weaning | Protein feed: late pregnancy and suckling |
| lambing start minus ~4 weeks | Vaccinate ewes before lambing (suggestion, product per farm) |
| lambing start minus ~1 week | Prepare lambing camps |
| ram in + gestation, to ram out + gestation | Lambing window |
| monthly from lambing start, 6 times | Dose lambs |

Rows marked "suggestion" are Claude's additions, not Dad's: show them as suggestions the farmer can
turn off. Wet-winter dosing: a reminder the farmer can switch on, or tie it to the rain readings.

## Recommended practice

- A "Recommended practice: sheep breeding" card on the flock / breeding plan, in English and Afrikaans,
  listing the steps above with a short why for each.
- Farm owners can switch each step on or off and change the day offsets; save per farm.
- When the breeding plan dates change, move the generated tasks (do not duplicate them); deleting the
  plan removes tasks that are not done yet.
- Same idea later for cattle (bulls in, 283 days), but sheep first.

## When done

Add a line to `docs/PROJECT_NOTES.md`, add it to the What's new tour, and delete this file or mark it done.
