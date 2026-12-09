-- Tasks can be planned for the morning or the afternoon of their day (empty = any time).
alter table public.tasks add column if not exists time_of_day text
  check (time_of_day in ('morning', 'afternoon'));
