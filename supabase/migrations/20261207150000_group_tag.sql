-- A short tag on a flock or herd (e.g. "Red ear tag", "2024 ewe lambs"), shown wherever the group is listed.
-- Same access as the rest of livestock_groups (farm members).
alter table public.livestock_groups add column tag text check (tag is null or length(tag) <= 40);
