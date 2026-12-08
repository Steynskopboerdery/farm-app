-- Plant checks: any member of the farm may have a plant photo read (workers find the problems in the field).
-- Receipts and field maps stay owners only. The daily limit per farm still applies (worker/index.ts).
create or replace function public.use_ai_scan(p_farm uuid, p_mode text)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then return 0; end if;
  if p_mode = 'disease' then
    if not private.is_member(p_farm) then return 0; end if;
  elsif not private.is_owner(p_farm) then return 0;
  end if;
  insert into public.ai_usage (farm_id, day, mode, count) values (p_farm, current_date, p_mode, 1)
  on conflict (farm_id, day, mode) do update set count = public.ai_usage.count + 1
  returning count into n;
  return n;
end $$;
revoke execute on function public.use_ai_scan(uuid, text) from public, anon;
grant execute on function public.use_ai_scan(uuid, text) to authenticated;
