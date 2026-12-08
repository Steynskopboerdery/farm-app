-- Crop health history: one small row per field (or camp) per clear satellite picture: the average greenness (NDVI)
-- and how much of it was under cloud. Only numbers are kept, not the pictures.
create table public.crop_health (
  farm_id uuid not null references public.farms(id) on delete cascade,
  area_id uuid not null,
  area_kind text not null check (area_kind in ('field', 'camp')),
  date date not null,
  ndvi numeric not null,
  cloud numeric,
  scene_id text,
  created_at timestamptz not null default now(),
  primary key (area_id, date)
);
create index crop_health_farm_date on public.crop_health (farm_id, date desc);
alter table public.crop_health enable row level security;
create policy "members view crop health" on public.crop_health for select to authenticated
  using ((select private.is_member(farm_id)));
create policy "members add crop health" on public.crop_health for insert to authenticated
  with check ((select private.is_member(farm_id)));
create policy "members update crop health" on public.crop_health for update to authenticated
  using ((select private.is_member(farm_id))) with check ((select private.is_member(farm_id)));
