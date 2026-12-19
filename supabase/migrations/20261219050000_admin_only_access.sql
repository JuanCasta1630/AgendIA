alter table public.profiles
  drop constraint if exists profiles_role_check;

update public.profiles
  set role = 'admin'
  where role = 'reception';

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('patient', 'admin'));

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

create or replace function public.is_reception_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin();
$$;

revoke all on function public.is_reception_staff() from public;
grant execute on function public.is_reception_staff() to authenticated;

drop policy if exists "Profiles are viewable by owner or reception" on public.profiles;
drop policy if exists "Profiles are viewable by owner or admin" on public.profiles;
create policy "Profiles are viewable by owner or admin"
  on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Customers are viewable by owner or reception" on public.customers;
drop policy if exists "Customers are viewable by owner or admin" on public.customers;
create policy "Customers are viewable by owner or admin"
  on public.customers for select to authenticated
  using (auth_user_id = auth.uid() or public.is_admin());

drop policy if exists "Reception or owner can read appointments" on public.appointments;
drop policy if exists "Admin or owner can read appointments" on public.appointments;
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
drop policy if exists "Admins can update appointments" on public.appointments;
create policy "Admins can update appointments"
  on public.appointments for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Queue tickets are viewable by owner or reception" on public.queue_tickets;
drop policy if exists "Queue tickets are viewable by owner or admin" on public.queue_tickets;
create policy "Queue tickets are viewable by owner or admin"
  on public.queue_tickets for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Reception can update queue tickets" on public.queue_tickets;
drop policy if exists "Admins can update queue tickets" on public.queue_tickets;
create policy "Admins can update queue tickets"
  on public.queue_tickets for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());
