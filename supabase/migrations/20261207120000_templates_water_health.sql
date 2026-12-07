-- Less typing, water points and animal health reminders. All farm data: every member of the farm may see and add.
--   record_templates  saved mixes for spray, fertiliser and animal dosing ("Use template" fills the form)
--   water_points      boreholes, springs, dams, troughs and tanks, shown on the map
--   water_checks      a check of a water point: working or not, level, reading, note
--   animal_events.next_due  when the next dose or vaccination is due (shown on Home as a reminder)

create table public.record_templates (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  kind text not null check (kind in ('spray', 'fertiliser', 'dosing', 'vaccination')),
  name text not null check (length(trim(name)) between 1 and 60),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz
);
create index record_templates_farm on public.record_templates (farm_id, kind);

create table public.water_points (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  kind text not null default 'trough' check (kind in ('borehole', 'spring', 'dam', 'trough', 'tank', 'other')),
  name text not null check (length(trim(name)) between 1 and 60),
  lat double precision not null,
  lng double precision not null,
  notes text,
  check_every_days int check (check_every_days is null or check_every_days between 1 and 365),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz,
  unique (farm_id, id)
);
create index water_points_farm on public.water_points (farm_id);

create table public.water_checks (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  water_point_id uuid not null,
  date date not null default current_date,
  status text not null default 'ok' check (status in ('ok', 'low', 'broken', 'dry')),
  level_pct int check (level_pct is null or level_pct between 0 and 100),
  reading numeric(12, 2),              -- meter reading, or depth in metres for a borehole
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz,
  foreign key (farm_id, water_point_id) references public.water_points(farm_id, id) on delete cascade
);
create index water_checks_point on public.water_checks (water_point_id, date desc);

alter table public.animal_events add column next_due date;

do $$
declare t text;
begin
  foreach t in array array['record_templates', 'water_points', 'water_checks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_row()', t);
    execute format('create policy "members all" on public.%I for all to authenticated using ((select private.is_member(farm_id))) with check ((select private.is_member(farm_id)))', t);
  end loop;
end $$;
