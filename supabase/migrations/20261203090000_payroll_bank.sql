-- Payroll, payment files and bank statement matching. All owners-only: workers never see pay or bank details.
--   staff_pay       how each worker is paid (basis, rate, UIF, fixed PAYE) and their bank account
--   pay_runs        a pay period (draft until finalised; finalising books the wages as costs)
--   pay_lines       one line per worker per pay run
--   payees          suppliers you pay by EFT, with their bank account
--   bank_lines      lines imported from a bank statement (CSV), matched to receipts, costs and wages
-- Payment files themselves are made on the phone and uploaded in the bank's own business banking.

create table public.staff_pay (
  staff_id uuid primary key references public.staff(id) on delete cascade,
  farm_id uuid not null references public.farms(id) on delete cascade,
  pay_basis text not null default 'daily' check (pay_basis in ('monthly', 'daily', 'hourly')),
  rate numeric(12, 2) not null default 0 check (rate >= 0),
  uif boolean not null default true,
  paye numeric(12, 2) not null default 0 check (paye >= 0),       -- fixed monthly PAYE, if any
  account_holder text,
  bank_name text,
  account_number text check (account_number is null or account_number ~ '^[0-9]{5,16}$'),
  branch_code text check (branch_code is null or branch_code ~ '^[0-9]{6}$'),
  account_type text check (account_type is null or account_type in ('cheque', 'savings', 'transmission')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pay_runs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  pay_date date not null,
  status text not null default 'draft' check (status in ('draft', 'final')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  deleted_at timestamptz,
  unique (farm_id, id)
);

create table public.pay_lines (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  pay_run_id uuid not null,
  staff_id uuid not null references public.staff(id) on delete cascade,
  pay_basis text not null check (pay_basis in ('monthly', 'daily', 'hourly')),
  rate numeric(12, 2) not null default 0,
  units numeric(8, 2) not null default 0,            -- months, days or hours
  basic numeric(12, 2) not null default 0,
  overtime numeric(12, 2) not null default 0,
  bonus numeric(12, 2) not null default 0,
  deductions numeric(12, 2) not null default 0,      -- other deductions (advances, loans)
  deduction_note text,
  uif_employee numeric(12, 2) not null default 0,
  uif_employer numeric(12, 2) not null default 0,
  paye numeric(12, 2) not null default 0,
  gross numeric(12, 2) not null default 0,
  net numeric(12, 2) not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pay_run_id, staff_id),
  foreign key (farm_id, pay_run_id) references public.pay_runs(farm_id, id) on delete cascade
);

create table public.payees (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  bank_name text,
  account_number text not null check (account_number ~ '^[0-9]{5,16}$'),
  branch_code text not null check (branch_code ~ '^[0-9]{6}$'),
  account_type text check (account_type is null or account_type in ('cheque', 'savings', 'transmission')),
  reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.bank_lines (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  account_label text not null default '',
  date date not null,
  description text not null default '',
  amount numeric(14, 2) not null,                    -- money in positive, money out negative
  balance numeric(14, 2),
  line_key text not null,                            -- stops the same statement line being imported twice
  status text not null default 'open' check (status in ('open', 'matched', 'ignored')),
  receipt_id uuid,
  cost_id uuid,
  pay_line_id uuid references public.pay_lines(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, line_key),
  foreign key (farm_id, receipt_id) references public.receipts(farm_id, id) on delete set null (receipt_id),
  foreign key (cost_id) references public.costs(id) on delete set null
);
create index bank_lines_farm_date on public.bank_lines (farm_id, date desc);

-- Wages booked as costs when a pay run is finalised (removed again if it is reopened).
alter table public.costs add column pay_run_id uuid;
alter table public.costs add constraint costs_pay_run_fkey
  foreign key (farm_id, pay_run_id) references public.pay_runs(farm_id, id) on delete cascade;

-- Which bank's payment file to make, and the column layout (set once to match the bank's import screen).
alter table public.farm_settings add column payment_bank text, add column payment_layout jsonb;

do $$
declare t text;
begin
  foreach t in array array['staff_pay', 'pay_runs', 'pay_lines', 'payees', 'bank_lines'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
    -- Change history for pay records (statement lines are many and change little; staff_pay has no id column).
    if t in ('pay_runs', 'pay_lines', 'payees') then
      execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_row()', t);
    end if;
    execute format('create policy "owners all" on public.%I for all to authenticated using ((select private.is_owner(farm_id))) with check ((select private.is_owner(farm_id)))', t);
  end loop;
end $$;
