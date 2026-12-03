---
name: add-database-change
description: Use when FarmPlans needs a new table, column, policy or database function. Writes the migration with the right row level security (owners only for money), applies it to Supabase and checks it.
---

# Database change (Supabase project `eozzivvksyhuhwidoobj`)

1. **Look first.** List the existing tables with the Supabase tools and read the newest file in `supabase/migrations/` as the model (e.g. `20261203090000_payroll_bank.sql`).
2. **Write a new file** `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql`. Start with a comment saying what the tables are for and who may see them.
3. **Every new table must have:**
   - `farm_id uuid not null references public.farms(id) on delete cascade`
   - `created_at` / `updated_at`, and `deleted_at` if records are removed softly
   - row level security enabled and `grant select, insert, update, delete ... to authenticated`
   - trigger `set_updated_at` (`private.set_updated_at()`) and, for important data, trigger `audit` (`private.audit_row()`)
   - policies using `(select private.is_member(farm_id))` for farm data, or `(select private.is_owner(farm_id))` for **anything about money, pay or bank details**. Workers must never see money. The payroll migration loops over table names with `format()`; copy that pattern.
4. **Apply it** with the Supabase `apply_migration` tool (migrations in the folder are already applied; new ones are applied with the tools).
5. **Check it:** run the Supabase `get_advisors` security check, fix anything it reports for the new tables, and test with SQL that a worker cannot read owner-only tables.
6. Regenerate types into `src/lib/database.types.ts` (Supabase `generate_typescript_types`) and run `npx tsc -b`.
7. Adding farm data (not structure) is the `load-farm-data` skill.

Ask Nicholas before anything that deletes data or cannot be undone, or that costs money (new paid add-ons, bigger database).
