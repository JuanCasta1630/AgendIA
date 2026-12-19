alter table public.customers
  add column if not exists document_type text not null default 'CC',
  add column if not exists document_number text,
  add column if not exists auth_user_id uuid references auth.users (id) on delete set null;

create unique index if not exists customers_document_unique
  on public.customers (document_type, document_number)
  where document_number is not null;

create unique index if not exists customers_auth_user_unique
  on public.customers (auth_user_id)
  where auth_user_id is not null;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  document_type text not null default 'CC',
  document_number text not null,
  phone text not null,
  role text not null default 'patient' check (role in ('patient', 'admin')),
  created_at timestamptz not null default now(),
  constraint profiles_document_type_number_unique unique (document_type, document_number)
);

create or replace function public.handle_new_patient_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if nullif(trim(new.raw_user_meta_data ->> 'full_name'), '') is not null
    and nullif(trim(new.raw_user_meta_data ->> 'document_number'), '') is not null
    and nullif(trim(new.raw_user_meta_data ->> 'phone'), '') is not null then
    insert into public.profiles (
      user_id,
      full_name,
      document_type,
      document_number,
      phone
    ) values (
      new.id,
      trim(new.raw_user_meta_data ->> 'full_name'),
      coalesce(nullif(trim(new.raw_user_meta_data ->> 'document_type'), ''), 'CC'),
      regexp_replace(trim(new.raw_user_meta_data ->> 'document_number'), '[^[:alnum:]]', '', 'g'),
      trim(new.raw_user_meta_data ->> 'phone')
    ) on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_patient_profile on auth.users;
create trigger on_auth_user_created_patient_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_patient_profile();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.queue_services (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{2,4}$'),
  name text not null unique,
  description text not null,
  is_active boolean not null default true
);

insert into public.queue_services (id, code, name, description)
values
  ('b2000000-0000-4000-8000-000000000001', 'FAR', 'Farmacia', 'Turno para reclamar medicamentos autorizados.'),
  ('b2000000-0000-4000-8000-000000000002', 'LAB', 'Toma de muestras', 'Atención por llegada para servicios de laboratorio habilitados.'),
  ('b2000000-0000-4000-8000-000000000003', 'ORI', 'Orientación', 'Información y orientación en recepción.')
on conflict (id) do update
  set code = excluded.code,
      name = excluded.name,
      description = excluded.description,
      is_active = true;

create table if not exists public.queue_counters (
  queue_service_id uuid not null references public.queue_services (id),
  queue_date date not null,
  last_number integer not null check (last_number > 0),
  primary key (queue_service_id, queue_date)
);

create table if not exists public.queue_tickets (
  id uuid primary key default gen_random_uuid(),
  queue_service_id uuid not null references public.queue_services (id),
  customer_id uuid not null references public.customers (id),
  user_id uuid references auth.users (id) on delete set null,
  queue_date date not null,
  ticket_number integer not null check (ticket_number > 0),
  status text not null default 'waiting'
    check (status in ('waiting', 'called', 'serving', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (queue_service_id, queue_date, ticket_number)
);

create index if not exists queue_tickets_active_order_idx
  on public.queue_tickets (queue_service_id, queue_date, ticket_number)
  where status in ('waiting', 'called', 'serving');

create or replace function public.next_queue_number(p_service_id uuid, p_queue_date date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_number integer;
begin
  if not exists (
    select 1 from public.queue_services
    where id = p_service_id and is_active = true
  ) then
    raise exception 'Queue service is unavailable';
  end if;

  insert into public.queue_counters (queue_service_id, queue_date, last_number)
  values (p_service_id, p_queue_date, 1)
  on conflict (queue_service_id, queue_date)
  do update set last_number = public.queue_counters.last_number + 1
  returning last_number into assigned_number;

  return assigned_number;
end;
$$;

revoke all on function public.next_queue_number(uuid, date) from public;
grant execute on function public.next_queue_number(uuid, date) to service_role;

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.appointments enable row level security;
alter table public.queue_services enable row level security;
alter table public.queue_counters enable row level security;
alter table public.queue_tickets enable row level security;

drop policy if exists "Profiles are viewable by owner" on public.profiles;
create policy "Profiles are viewable by owner or admin"
  on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Patients can create their own profile" on public.profiles;
create policy "Patients can create their own profile"
  on public.profiles for insert to authenticated
  with check (user_id = auth.uid() and role = 'patient');

drop policy if exists "Profiles are editable by owner" on public.profiles;
create policy "Profiles are editable by owner"
  on public.profiles for update to authenticated
  using (user_id = auth.uid() and role = 'patient')
  with check (user_id = auth.uid() and role = 'patient');

drop policy if exists "Customers are viewable by owner or reception" on public.customers;
create policy "Customers are viewable by owner or admin"
  on public.customers for select to authenticated
  using (auth_user_id = auth.uid() or public.is_admin());

drop policy if exists "Reception can read appointments" on public.appointments;
create policy "Admin or owner can read appointments"
  on public.appointments for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.customers
      where customers.id = appointments.customer_id
        and customers.auth_user_id = auth.uid()
    )
  );

drop policy if exists "Reception can update appointments" on public.appointments;
create policy "Admins can update appointments"
  on public.appointments for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Active queue services are publicly readable"
  on public.queue_services for select to anon, authenticated
  using (is_active = true);

create policy "Queue tickets are viewable by owner or admin"
  on public.queue_tickets for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "Admins can update queue tickets"
  on public.queue_tickets for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, update on public.profiles to authenticated;
grant select on public.customers to authenticated;
grant select, update on public.appointments to authenticated;
grant select on public.queue_services to anon, authenticated;
grant select, update on public.queue_tickets to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'queue_tickets'
    ) then
    alter publication supabase_realtime add table public.queue_tickets;
  end if;
end
$$;
