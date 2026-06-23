-- ============================================================
-- Staff Shift Scheduler — Full Schema Migration
-- Run this in Supabase SQL Editor
-- ============================================================

-- ─── 1. companies ─────────────────────────────────────────────────────────────

create table if not exists public.companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  timezone   text not null default 'Asia/Kuala_Lumpur',
  created_at timestamptz not null default now()
);

-- ─── 2. employees ─────────────────────────────────────────────────────────────

create table if not exists public.employees (
  id                              uuid primary key default gen_random_uuid(),
  company_id                      uuid not null references public.companies(id) on delete cascade,
  auth_user_id                    uuid references auth.users(id) on delete set null,
  full_name                       text not null,
  preferred_name                  text,
  email                           text not null,
  phone                           text,
  department                      text not null,
  role                            text not null default 'employee'
                                    check (role in ('manager', 'employee')),
  employment_type                 text not null default 'full_time'
                                    check (employment_type in ('full_time', 'part_time', 'contract')),
  hourly_rate                     numeric(10,2),
  max_hours_per_week              integer not null default 48,
  min_rest_hours_between_shifts   integer not null default 8,
  is_active                       boolean not null default true,
  created_at                      timestamptz not null default now(),
  unique (company_id, email)
);

create index if not exists employees_company_id_idx   on public.employees(company_id);
create index if not exists employees_auth_user_id_idx on public.employees(auth_user_id);
create index if not exists employees_department_idx   on public.employees(company_id, department);

-- ─── 3. shift_templates ───────────────────────────────────────────────────────

create table if not exists public.shift_templates (
  id               uuid primary key default gen_random_uuid(),
  company_id       uuid not null references public.companies(id) on delete cascade,
  name             text not null,
  start_time       time not null,
  end_time         time not null,
  crosses_midnight boolean not null default false,
  color            text not null default '#3B82F6',
  break_minutes    integer not null default 30,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

create index if not exists shift_templates_company_id_idx on public.shift_templates(company_id);

-- ─── 4. shift_rules ───────────────────────────────────────────────────────────

create table if not exists public.shift_rules (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references public.companies(id) on delete cascade,
  shift_template_id uuid not null references public.shift_templates(id) on delete cascade,
  department        text,
  required_role     text,
  min_staff_count   smallint not null default 1,
  applies_to_days   integer[] not null default '{0,1,2,3,4,5,6}',
  is_active         boolean not null default true,
  created_at        timestamptz not null default now()
);

create index if not exists shift_rules_company_id_idx on public.shift_rules(company_id);

-- ─── 5. schedules ─────────────────────────────────────────────────────────────

create table if not exists public.schedules (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references public.companies(id) on delete cascade,
  employee_id       uuid not null references public.employees(id) on delete cascade,
  shift_template_id uuid references public.shift_templates(id) on delete set null,
  schedule_date     date not null,
  status            text not null default 'scheduled'
                      check (status in ('scheduled', 'confirmed', 'cancelled', 'swapped')),
  is_published      boolean not null default false,
  published_by      uuid references auth.users(id) on delete set null,
  published_at      timestamptz,
  notes             text,
  created_by        uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  unique (employee_id, schedule_date)
);

create index if not exists schedules_company_date_idx on public.schedules(company_id, schedule_date);
create index if not exists schedules_employee_id_idx  on public.schedules(employee_id);

-- ─── 6. availability ──────────────────────────────────────────────────────────

create table if not exists public.availability (
  id                 uuid primary key default gen_random_uuid(),
  employee_id        uuid not null references public.employees(id) on delete cascade,
  day_of_week        integer not null check (day_of_week between 0 and 6),
  is_available       boolean not null default true,
  preferred_shift_id uuid references public.shift_templates(id) on delete set null,
  notes              text,
  unique (employee_id, day_of_week)
);

create index if not exists availability_employee_id_idx on public.availability(employee_id);

-- ─── 7. swap_requests ─────────────────────────────────────────────────────────

create table if not exists public.swap_requests (
  id                    uuid primary key default gen_random_uuid(),
  company_id            uuid not null references public.companies(id) on delete cascade,
  requester_id          uuid not null references public.employees(id) on delete cascade,
  target_id             uuid references public.employees(id) on delete set null,
  requester_schedule_id uuid not null references public.schedules(id) on delete cascade,
  target_schedule_id    uuid references public.schedules(id) on delete set null,
  reason                text,
  status                text not null default 'pending'
                          check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'manager_approved')),
  manager_notes         text,
  reviewed_by           uuid references auth.users(id) on delete set null,
  reviewed_at           timestamptz,
  created_at            timestamptz not null default now()
);

create index if not exists swap_requests_company_status_idx on public.swap_requests(company_id, status);
create index if not exists swap_requests_requester_id_idx   on public.swap_requests(requester_id);
create index if not exists swap_requests_target_id_idx      on public.swap_requests(target_id);

-- ─── 8. time_off_requests ─────────────────────────────────────────────────────

create table if not exists public.time_off_requests (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  start_date  date not null,
  end_date    date not null,
  type        text not null default 'annual'
                check (type in ('annual', 'sick', 'unpaid', 'emergency', 'other')),
  reason      text,
  status      text not null default 'pending'
                check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists time_off_company_status_idx  on public.time_off_requests(company_id, status);
create index if not exists time_off_employee_id_idx     on public.time_off_requests(employee_id);

-- ─── 9. public_holidays ───────────────────────────────────────────────────────

create table if not exists public.public_holidays (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies(id) on delete cascade,
  holiday_date date not null,
  name_en      text not null,
  name_zh      text,
  is_paid      boolean not null default true,
  unique (company_id, holiday_date, name_en)
);

create index if not exists public_holidays_company_date_idx on public.public_holidays(company_id, holiday_date);

-- ============================================================
-- RLS SETUP
-- ============================================================

-- Enable RLS on all tables
alter table public.companies           enable row level security;
alter table public.employees           enable row level security;
alter table public.shift_templates     enable row level security;
alter table public.shift_rules         enable row level security;
alter table public.schedules           enable row level security;
alter table public.availability        enable row level security;
alter table public.swap_requests       enable row level security;
alter table public.time_off_requests   enable row level security;
alter table public.public_holidays     enable row level security;

-- ─── RLS helper function ──────────────────────────────────────────────────────

create or replace function public.get_my_employee_record()
returns public.employees
language sql
stable
security definer
set search_path = public
as $$
  select e.*
  from public.employees e
  where e.auth_user_id = (select auth.uid())
  limit 1;
$$;

-- ─── companies policies ───────────────────────────────────────────────────────

create policy "employees can view own company"
  on public.companies for select to authenticated
  using (id = (select get_my_employee_record()).company_id);

create policy "managers can manage company"
  on public.companies for all to authenticated
  using (
    id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  )
  with check (
    id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  );

-- ─── employees policies ───────────────────────────────────────────────────────

create policy "employees select"
  on public.employees for select to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (
      (select get_my_employee_record()).role = 'manager'
      or id = (select get_my_employee_record()).id
    )
  );

create policy "managers manage employees"
  on public.employees for all to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  )
  with check (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  );

-- ─── shift_templates policies ─────────────────────────────────────────────────

create policy "authenticated view shift templates"
  on public.shift_templates for select to authenticated
  using (company_id = (select get_my_employee_record()).company_id);

create policy "managers manage shift templates"
  on public.shift_templates for all to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  )
  with check (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  );

-- ─── shift_rules policies ─────────────────────────────────────────────────────

create policy "authenticated view shift rules"
  on public.shift_rules for select to authenticated
  using (company_id = (select get_my_employee_record()).company_id);

create policy "managers manage shift rules"
  on public.shift_rules for all to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  )
  with check (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  );

-- ─── schedules policies ───────────────────────────────────────────────────────

create policy "schedules select"
  on public.schedules for select to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (
      (select get_my_employee_record()).role = 'manager'
      or (
        employee_id = (select get_my_employee_record()).id
        and is_published = true
      )
    )
  );

create policy "managers manage schedules"
  on public.schedules for all to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  )
  with check (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  );

-- ─── availability policies ────────────────────────────────────────────────────

create policy "availability select"
  on public.availability for select to authenticated
  using (
    employee_id in (
      select id from public.employees
      where company_id = (select get_my_employee_record()).company_id
      and (
        (select get_my_employee_record()).role = 'manager'
        or id = (select get_my_employee_record()).id
      )
    )
  );

create policy "employees manage own availability"
  on public.availability for insert to authenticated
  with check (employee_id = (select get_my_employee_record()).id);

create policy "employees update own availability"
  on public.availability for update to authenticated
  using (employee_id = (select get_my_employee_record()).id)
  with check (employee_id = (select get_my_employee_record()).id);

create policy "managers manage all availability"
  on public.availability for all to authenticated
  using (
    employee_id in (
      select id from public.employees
      where company_id = (select get_my_employee_record()).company_id
    )
    and (select get_my_employee_record()).role = 'manager'
  )
  with check (
    employee_id in (
      select id from public.employees
      where company_id = (select get_my_employee_record()).company_id
    )
    and (select get_my_employee_record()).role = 'manager'
  );

-- ─── swap_requests policies ───────────────────────────────────────────────────

create policy "swap_requests select"
  on public.swap_requests for select to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (
      (select get_my_employee_record()).role = 'manager'
      or requester_id = (select get_my_employee_record()).id
      or target_id = (select get_my_employee_record()).id
    )
  );

create policy "employees insert swap requests"
  on public.swap_requests for insert to authenticated
  with check (
    company_id = (select get_my_employee_record()).company_id
    and requester_id = (select get_my_employee_record()).id
  );

create policy "swap_requests update"
  on public.swap_requests for update to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (
      (select get_my_employee_record()).role = 'manager'
      or target_id = (select get_my_employee_record()).id
      or requester_id = (select get_my_employee_record()).id
    )
  );

-- ─── time_off_requests policies ───────────────────────────────────────────────

create policy "time_off select"
  on public.time_off_requests for select to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (
      (select get_my_employee_record()).role = 'manager'
      or employee_id = (select get_my_employee_record()).id
    )
  );

create policy "employees submit time off"
  on public.time_off_requests for insert to authenticated
  with check (
    company_id = (select get_my_employee_record()).company_id
    and employee_id = (select get_my_employee_record()).id
  );

create policy "time_off update"
  on public.time_off_requests for update to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (
      (select get_my_employee_record()).role = 'manager'
      or (
        employee_id = (select get_my_employee_record()).id
        and status = 'pending'
      )
    )
  );

-- ─── public_holidays policies ─────────────────────────────────────────────────

create policy "authenticated view public holidays"
  on public.public_holidays for select to authenticated
  using (company_id = (select get_my_employee_record()).company_id);

create policy "managers manage public holidays"
  on public.public_holidays for all to authenticated
  using (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  )
  with check (
    company_id = (select get_my_employee_record()).company_id
    and (select get_my_employee_record()).role = 'manager'
  );
