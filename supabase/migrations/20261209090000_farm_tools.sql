-- Farm tools, 9 Dec 2026:
--   soil_tests            lab results per field (pH, P, K, Ca, Mg, carbon...), used for fertiliser and lime suggestions
--   plant_checks          a photo of a sick plant, what the AI thinks it is, and what the farmer confirmed; pinned to a field
--   plant-photos bucket   the photos for plant_checks (members add and view, owners remove)
--   usage_events          which screens people open (screen names only, never record contents); app admin reads
--   usage_summary()       per farm and screen: opens, people, last used, last 30 days (app admin only)
--   water_points.sensor_token + water_sensor_reading()   a level sensor sends its reading with its own key
--   inventory_movements.stock_take   marks the correction made by a stock-take

-- ---------- soil tests
create table public.soil_tests (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  field_id uuid not null,
  date date not null default current_date,
  lab text,
  depth_cm int check (depth_cm is null or depth_cm between 1 and 200),
  ph_kcl numeric(4, 2) check (ph_kcl is null or ph_kcl between 2 and 11),
  ph_water numeric(4, 2) check (ph_water is null or ph_water between 2 and 11),
  p_mg_kg numeric(8, 2),            -- phosphorus (Bray 1 / Citric acid, as the lab gives it)
  k_mg_kg numeric(8, 2),
  ca_mg_kg numeric(8, 2),
  mg_mg_kg numeric(8, 2),
  na_mg_kg numeric(8, 2),
  s_mg_kg numeric(8, 2),
  zn_mg_kg numeric(8, 2),
  cu_mg_kg numeric(8, 2),
  b_mg_kg numeric(8, 2),
  organic_c_pct numeric(5, 2),
  clay_pct numeric(5, 2),
  acid_sat_pct numeric(5, 2),       -- acid saturation
  resistance_ohm int,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz,
  foreign key (farm_id, field_id) references public.fields(farm_id, id) on delete cascade
);
create index soil_tests_field on public.soil_tests (field_id, date desc);

-- ---------- plant checks (disease / pest / shortage from a photo)
create table public.plant_checks (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  field_id uuid,
  date date not null default current_date,
  lat double precision,
  lng double precision,
  crop text,
  growth_stage text,
  photo_paths text[] not null default '{}',
  ai jsonb,                          -- what the AI answered (top causes, confidence, what to look for)
  diagnosis text,                    -- what the farmer confirmed it is
  confirmed boolean not null default false,
  severity text check (severity is null or severity in ('light', 'medium', 'bad')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz,
  foreign key (farm_id, field_id) references public.fields(farm_id, id) on delete set null (field_id)
);
create index plant_checks_farm on public.plant_checks (farm_id, date desc);
create index plant_checks_field on public.plant_checks (field_id, date desc);

do $$
declare t text;
begin
  foreach t in array array['soil_tests', 'plant_checks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_row()', t);
    execute format('create policy "members all" on public.%I for all to authenticated using ((select private.is_member(farm_id))) with check ((select private.is_member(farm_id)))', t);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plant-photos', 'plant-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "farm members view plant photos" on storage.objects for select to authenticated
  using (bucket_id = 'plant-photos' and (select private.is_member(private.photo_farm(name))));
create policy "farm members add plant photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'plant-photos' and (select private.is_member(private.photo_farm(name))));
create policy "farm owners remove plant photos" on storage.objects for delete to authenticated
  using (bucket_id = 'plant-photos' and (select private.is_owner(private.photo_farm(name))));

-- ---------- usage (screen names only)
create table public.usage_events (
  id bigint generated always as identity primary key,
  farm_id uuid references public.farms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  screen text not null check (length(screen) between 1 and 60),
  action text not null default 'view' check (length(action) between 1 and 30),
  created_at timestamptz not null default now()
);
create index usage_events_farm on public.usage_events (farm_id, created_at desc);
alter table public.usage_events enable row level security;
grant insert on public.usage_events to authenticated;
grant select on public.usage_events to authenticated;
create policy "add own usage" on public.usage_events for insert to authenticated
  with check (user_id = (select auth.uid()) and (farm_id is null or (select private.is_member(farm_id))));
create policy "app admin reads usage" on public.usage_events for select to authenticated
  using ((select private.is_app_admin()));

create or replace function public.usage_summary(days int default 90)
returns table (farm_id uuid, farm_name text, screen text, action text, opens bigint, people bigint, last_used timestamptz, last_30_days bigint)
language sql stable security definer set search_path = '' as $$
  select u.farm_id, f.name, u.screen, u.action, count(*), count(distinct u.user_id), max(u.created_at),
         count(*) filter (where u.created_at > now() - interval '30 days')
  from public.usage_events u left join public.farms f on f.id = u.farm_id
  where private.is_app_admin() and u.created_at > now() - make_interval(days => greatest(1, least(days, 3650)))
  group by u.farm_id, f.name, u.screen, u.action
  order by f.name, count(*) desc
$$;
revoke execute on function public.usage_summary(int) from public, anon;
grant execute on function public.usage_summary(int) to authenticated;

-- ---------- level sensors
alter table public.water_points add column sensor_token text unique check (sensor_token is null or length(sensor_token) >= 24);

-- Called by the app's server (/api/water-reading) for a sensor; needs no login, only the sensor's own key.
-- At most one reading a minute per water point.
create or replace function public.water_sensor_reading(p_token text, p_level_pct numeric default null, p_reading numeric default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  wp public.water_points;
  lvl int;
  st text;
begin
  if p_token is null or length(p_token) < 24 then return jsonb_build_object('ok', false, 'error', 'bad-key'); end if;
  select * into wp from public.water_points where sensor_token = p_token and deleted_at is null;
  if wp.id is null then return jsonb_build_object('ok', false, 'error', 'bad-key'); end if;
  if p_level_pct is null and p_reading is null then return jsonb_build_object('ok', false, 'error', 'no-reading'); end if;
  if exists (select 1 from public.water_checks c where c.water_point_id = wp.id and c.source = 'sensor' and c.created_at > now() - interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'too-often');
  end if;
  lvl := case when p_level_pct is null then null else greatest(0, least(100, round(p_level_pct)))::int end;
  st := case when lvl is null then 'ok' when lvl = 0 then 'dry' when lvl < 20 then 'low' else 'ok' end;
  insert into public.water_checks (farm_id, water_point_id, date, status, level_pct, reading, source, created_by)
  values (wp.farm_id, wp.id, (now() at time zone 'Africa/Johannesburg')::date, st, lvl, p_reading, 'sensor', null);
  return jsonb_build_object('ok', true, 'point', wp.name, 'status', st);
end $$;
revoke execute on function public.water_sensor_reading(text, numeric, numeric) from public;
grant execute on function public.water_sensor_reading(text, numeric, numeric) to anon, authenticated;

-- ---------- stock-take
alter table public.inventory_movements add column stock_take boolean not null default false;
