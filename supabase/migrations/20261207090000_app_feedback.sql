-- App feedback: the short "Help us improve" questionnaire that pops up every 5th time someone opens the app.
--   private.app_admins  people who look after FarmPlans itself (Nicholas). They never get the pop-up and can
--                       read every answer from every farm, to phone people and follow up.
--   app_feedback        one row per answered questionnaire, linked to the person (name, phone, email) and farm.
-- Everyone else can only add their own answers and read their own (to fill in their phone number next time).

create table private.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
insert into private.app_admins (user_id) values ('d439c69e-91a6-4922-8964-bdf5a4bc1fa3');  -- Nicholas

create or replace function private.is_app_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.app_admins a where a.user_id = (select auth.uid()))
$$;
grant execute on function private.is_app_admin() to authenticated;

-- The app asks this to decide whether to show the pop-up and the Feedback screen.
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_app_admin()
$$;
revoke execute on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

create table public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text,
  phone text,
  email text,
  role text check (role is null or role in ('owner', 'worker')),
  rating smallint check (rating is null or rating between 1 and 5),
  hardest text,              -- finding / map / typing / slow / other
  comment text,
  language text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index app_feedback_created on public.app_feedback (created_at desc);
create index app_feedback_user on public.app_feedback (user_id);

alter table public.app_feedback enable row level security;
grant select, insert, delete on public.app_feedback to authenticated;
create trigger set_updated_at before update on public.app_feedback for each row execute function private.set_updated_at();

create policy "add own answers" on public.app_feedback for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_member(farm_id)));
create policy "read own or admin" on public.app_feedback for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_app_admin()));
create policy "admin removes" on public.app_feedback for delete to authenticated
  using ((select private.is_app_admin()));
