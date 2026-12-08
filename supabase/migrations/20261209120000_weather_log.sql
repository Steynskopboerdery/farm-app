-- Hourly weather saved per farm (MET Norway, free), so a spray entered up to 2 days later can fill in its wind,
-- temperature and humidity from what the weather was at that hour.
create table public.weather_log (
  farm_id uuid not null references public.farms(id) on delete cascade,
  hour timestamptz not null,
  temp_c numeric,
  wind_kmh numeric,
  gust_kmh numeric,
  wind_dir numeric,
  humidity numeric,
  created_at timestamptz not null default now(),
  primary key (farm_id, hour)
);
alter table public.weather_log enable row level security;
-- Members may read; only the server writes.
create policy "members view weather log" on public.weather_log for select to authenticated
  using ((select private.is_member(farm_id)));

-- Only the last 2 days are kept: a spray keeps its own copy of the conditions, so older hours are not needed.
select cron.schedule('farm-weather-log', '7 * * * *', $$ delete from public.weather_log where hour < now() - interval '2 days'; select private.call_notify('{"mode":"weather_log"}'::jsonb) $$);

-- Sprays may now say their weather came from this log.
alter table public.field_operations drop constraint field_operations_weather_source_check;
alter table public.field_operations add constraint field_operations_weather_source_check
  check (weather_source is null or weather_source in ('forecast', 'manual', 'logged'));
