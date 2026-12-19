create extension if not exists btree_gist;

create table if not exists public.services (
  id text primary key,
  name text not null,
  duration_minutes integer not null check (duration_minutes > 0),
  is_active boolean not null default true
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  service_id text not null references public.services (id),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text not null,
  appointment_date date not null,
  appointment_time time not null,
  duration_minutes integer not null check (duration_minutes > 0),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint appointments_no_overlapping_active_times
    exclude using gist (
      appointment_date with =,
      tsrange(
        appointment_date + appointment_time,
        appointment_date + appointment_time + duration_minutes * interval '1 minute',
        '[)'
      ) with &&
    ) where (status in ('pending', 'confirmed'))
);

alter table public.services enable row level security;
alter table public.appointments enable row level security;

insert into public.services (id, name, duration_minutes)
values
  ('a1000000-0000-4000-8000-000000000001', 'Consulta general', 30),
  ('a1000000-0000-4000-8000-000000000002', 'Especialidad médica', 30),
  ('a1000000-0000-4000-8000-000000000003', 'Psicología', 50),
  ('a1000000-0000-4000-8000-000000000004', 'Odontología', 45),
  ('a1000000-0000-4000-8000-000000000005', 'Nutrición', 45),
  ('a1000000-0000-4000-8000-000000000006', 'Optometría', 30),
  ('a1000000-0000-4000-8000-000000000007', 'Vacunación', 15)
on conflict (id) do nothing;