-- Extra layers for the farm map (terrain, drainage, geology, groundwater targets...), each a GeoJSON
-- FeatureCollection with a style kind the app knows how to draw. Everyone on the farm can see them;
-- owners add and change them. Made for Spitskop first; any farm can have its own.
create table public.map_layers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  key text not null,                 -- e.g. 'contours', 'drainage', 'geology', 'targets'
  name text not null,
  name_af text,
  style text not null,               -- how the app draws it (see MapLayers in the app)
  sort int not null default 0,
  source text,                       -- where the data came from
  note text,                         -- what it shows and how reliable it is
  geojson jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz,
  unique (farm_id, key)
);
alter table public.map_layers enable row level security;
grant select, insert, update, delete on public.map_layers to authenticated;
create trigger set_updated_at before update on public.map_layers for each row execute function private.set_updated_at();
create policy "members read" on public.map_layers for select to authenticated using ((select private.is_member(farm_id)));
create policy "owners insert" on public.map_layers for insert to authenticated with check ((select private.is_owner(farm_id)));
create policy "owners update" on public.map_layers for update to authenticated
  using ((select private.is_owner(farm_id))) with check ((select private.is_owner(farm_id)));
create policy "owners delete" on public.map_layers for delete to authenticated using ((select private.is_owner(farm_id)));
