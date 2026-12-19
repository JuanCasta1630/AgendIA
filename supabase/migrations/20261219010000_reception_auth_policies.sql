alter table public.appointments
  add column if not exists channel text not null default 'web';

alter table public.appointments
  drop constraint if exists appointments_status_check;

alter table public.appointments
  add constraint appointments_status_check
  check (status in ('pending', 'confirmed', 'cancelled', 'completed', 'no_show'));

alter table public.appointments
  drop constraint if exists appointments_channel_check;

alter table public.appointments
  add constraint appointments_channel_check
  check (channel in ('web', 'whatsapp', 'walk_in'));

drop policy if exists "Reception can read appointments" on public.appointments;
create policy "Reception can read appointments"
  on public.appointments for select to authenticated
  using (true);

drop policy if exists "Reception can update appointments" on public.appointments;
create policy "Reception can update appointments"
  on public.appointments for update to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can read services" on public.services;
create policy "Authenticated users can read services"
  on public.services for select to authenticated
  using (true);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'appointments'
    ) then
    alter publication supabase_realtime add table public.appointments;
  end if;
end
$$;