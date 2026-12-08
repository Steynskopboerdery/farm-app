-- Tax helpers for the accountant (owners only; workers never see money).
--   tax_livestock   animals counted per class at the end of a tax year, with the value per animal used
--                   (SARS standard value, or the farmer's own value within 20%)
--   farm_assets     tractors, implements, vehicles and other equipment, for wear and tear
--   farm_settings.pays_sdl   whether the farm pays the 1% skills levy (wages over R500 000 a year)

create table public.tax_livestock (
  farm_id uuid not null references public.farms(id) on delete cascade,
  as_at date not null,
  species text not null,
  class text not null,
  quantity integer not null default 0 check (quantity >= 0),
  value_each numeric(10, 2) not null default 0 check (value_each >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (farm_id, as_at, species, class)
);

create table public.farm_assets (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null,
  kind text not null default 'implement' check (kind in ('tractor', 'implement', 'vehicle', 'building', 'other')),
  vehicle_id uuid references public.vehicles(id) on delete set null,
  bought_on date not null,
  cost numeric(14, 2) not null check (cost >= 0),          -- without VAT if the farm claims VAT back
  method text not null default '12b' check (method in ('12b', 'straight', 'small')),
  years integer check (years is null or years between 1 and 50),
  sold_on date,
  sold_for numeric(14, 2) check (sold_for is null or sold_for >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz
);
create index farm_assets_farm on public.farm_assets (farm_id);

do $$
declare t text;
begin
  foreach t in array array['tax_livestock', 'farm_assets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
    execute format('create policy "owners all" on public.%I for all to authenticated using ((select private.is_owner(farm_id))) with check ((select private.is_owner(farm_id)))', t);
  end loop;
end $$;

alter table public.farm_settings add column if not exists pays_sdl boolean not null default false;
