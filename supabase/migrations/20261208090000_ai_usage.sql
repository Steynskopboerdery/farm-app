-- How many AI photo readings each farm used per day (receipts now, disease photos later).
-- Used to stop runaway costs (daily limit) and later for subscription limits per month.
-- Nobody reads or writes the table directly: only through use_ai_scan(), which checks the caller is a farm owner.
create table public.ai_usage (
  farm_id uuid not null references public.farms(id) on delete cascade,
  day date not null default current_date,
  mode text not null check (mode in ('receipt', 'fieldmap', 'disease')),
  count int not null default 0,
  primary key (farm_id, day, mode)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Counts one reading for the farm and returns today's total for that kind (0 if the caller is not an owner).
create or replace function public.use_ai_scan(p_farm uuid, p_mode text)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null or not private.is_owner(p_farm) then return 0; end if;
  insert into public.ai_usage (farm_id, day, mode, count) values (p_farm, current_date, p_mode, 1)
  on conflict (farm_id, day, mode) do update set count = public.ai_usage.count + 1
  returning count into n;
  return n;
end $$;
revoke execute on function public.use_ai_scan(uuid, text) from public, anon;
grant execute on function public.use_ai_scan(uuid, text) to authenticated;
