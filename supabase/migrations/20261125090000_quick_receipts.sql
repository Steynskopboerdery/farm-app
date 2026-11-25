-- Quick Receipt: one photo of a slip becomes cost lines (or a sale), each sorted into a division and category.
--   receipts          one row per photographed slip (the original photo/PDF, what was read, totals)
--   costs             gain a division, the receipt they came from, and an optional crop tag
--   sales             gain the receipt they came from (money received: wool, animals, crops)
--   cost_categories   the farm's own extra categories, per division
--   category_rules    what the farmer corrected, per supplier and item, so the next slip is sorted the same way
-- Money stays owners-only, like costs and sales.

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  kind text not null default 'expense' check (kind in ('expense', 'income')),
  date date not null default current_date,
  supplier text,                 -- who issued the slip (for income: the buyer / agent)
  total_amount numeric(12, 2),
  vat_amount numeric(12, 2),
  payment_method text check (payment_method in ('cash', 'card', 'eft', 'account', 'other')),
  file_path text,                -- original photo or PDF in the private 'receipts' bucket
  reader text check (reader in ('ai', 'phone', 'manual')),
  reading jsonb,                 -- what was read off the slip, kept for checking later
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz,
  unique (farm_id, id)
);
alter table public.receipts enable row level security;
grant select, insert, update, delete on public.receipts to authenticated;
create trigger set_updated_at before update on public.receipts for each row execute function private.set_updated_at();
create trigger audit after insert or update or delete on public.receipts for each row execute function private.audit_row();
create policy "owners all" on public.receipts for all to authenticated
  using ((select private.is_owner(farm_id))) with check ((select private.is_owner(farm_id)));
create index receipts_farm_date on public.receipts (farm_id, date desc);

-- Costs: division + category (built-in key, or 'custom:<id>' for the farm's own), receipt link, crop tag.
alter table public.costs drop constraint costs_category_check;
alter table public.costs add column division text, add column receipt_id uuid, add column crop text;
update public.costs set
  division = case category when 'fuel' then 'vehicles' when 'machinery' then 'vehicles' when 'labour' then 'labour' else 'general' end,
  category = case category when 'machinery' then 'repairs' when 'labour' then 'wages' else category end;
alter table public.costs alter column division set default 'general', alter column division set not null;
alter table public.costs add constraint costs_division_check
  check (division in ('crops', 'livestock', 'vehicles', 'infrastructure', 'labour', 'general'));
alter table public.costs add constraint costs_category_check
  check (category ~ '^([a-z_]{2,40}|custom:[0-9a-f-]{36})$');
alter table public.costs add constraint costs_receipt_fkey
  foreign key (farm_id, receipt_id) references public.receipts(farm_id, id) on delete set null (receipt_id);
create index costs_receipt on public.costs (receipt_id) where receipt_id is not null;

alter table public.sales add column receipt_id uuid, add column category text;
alter table public.sales add constraint sales_receipt_fkey
  foreign key (farm_id, receipt_id) references public.receipts(farm_id, id) on delete set null (receipt_id);
alter table public.sales add constraint sales_category_check
  check (category is null or category ~ '^([a-z_]{2,40}|custom:[0-9a-f-]{36})$');

-- The farm's own categories. Deleting one hides it from the lists; old entries keep their name.
create table public.cost_categories (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  division text not null check (division in ('crops', 'livestock', 'vehicles', 'infrastructure', 'labour', 'general', 'income')),
  name text not null check (length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz
);
alter table public.cost_categories enable row level security;
grant select, insert, update, delete on public.cost_categories to authenticated;
create trigger set_updated_at before update on public.cost_categories for each row execute function private.set_updated_at();
create policy "owners all" on public.cost_categories for all to authenticated
  using ((select private.is_owner(farm_id))) with check ((select private.is_owner(farm_id)));
create unique index cost_categories_name on public.cost_categories (farm_id, division, lower(trim(name))) where deleted_at is null;

-- Learned sorting. supplier_key '' = any supplier; item_key '' = everything from that supplier.
create table public.category_rules (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  supplier_key text not null default '',
  item_key text not null default '',
  division text not null check (division in ('crops', 'livestock', 'vehicles', 'infrastructure', 'labour', 'general', 'income')),
  category text not null check (category ~ '^([a-z_]{2,40}|custom:[0-9a-f-]{36})$'),
  hits int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, supplier_key, item_key)
);
alter table public.category_rules enable row level security;
grant select, insert, update, delete on public.category_rules to authenticated;
create trigger set_updated_at before update on public.category_rules for each row execute function private.set_updated_at();
create policy "owners all" on public.category_rules for all to authenticated
  using ((select private.is_owner(farm_id))) with check ((select private.is_owner(farm_id)));
