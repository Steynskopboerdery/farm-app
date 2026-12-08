-- Water section: every kind of water point (also windpumps, taps, valves, pumps, reservoirs), the pipes between them,
-- storage sizes and heights, and a slot for a level sensor to be connected later. All farm members may see and add.
alter table public.water_points drop constraint if exists water_points_kind_check;
alter table public.water_points add constraint water_points_kind_check
  check (kind in ('borehole', 'windpump', 'spring', 'dam', 'tank', 'reservoir', 'trough', 'tap', 'valve', 'pump', 'other'));
alter table public.water_points
  add column capacity_litres numeric(14, 0) check (capacity_litres is null or capacity_litres >= 0),
  add column height_m numeric(7, 1),                                   -- ground height, from satellite heights or measured
  add column stand_m numeric(5, 1) check (stand_m is null or stand_m between 0 and 100), -- tank stand height above ground
  add column depth_m numeric(7, 1) check (depth_m is null or depth_m between 0 and 2000), -- borehole depth
  add column sensor_kind text check (sensor_kind is null or sensor_kind in ('float', 'pressure', 'ultrasonic', 'flow', 'other')),
  add column sensor_id text check (sensor_id is null or length(sensor_id) <= 120);
alter table public.water_checks add column source text not null default 'manual' check (source in ('manual', 'sensor'));

create table public.water_pipes (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  kind text not null default 'main' check (kind in ('main', 'branch', 'irrigation', 'overflow', 'other')),
  diameter_mm int check (diameter_mm is null or diameter_mm between 10 and 1000),
  material text check (material is null or length(material) <= 40),
  line jsonb not null,                                                 -- GeoJSON LineString along the pipe
  from_point_id uuid references public.water_points(id) on delete set null,
  to_point_id uuid references public.water_points(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz
);
create index water_pipes_farm on public.water_pipes (farm_id);
alter table public.water_pipes enable row level security;
grant select, insert, update, delete on public.water_pipes to authenticated;
create trigger set_updated_at before update on public.water_pipes for each row execute function private.set_updated_at();
create trigger audit after insert or update or delete on public.water_pipes for each row execute function private.audit_row();
create policy "members all" on public.water_pipes for all to authenticated
  using ((select private.is_member(farm_id))) with check ((select private.is_member(farm_id)));
