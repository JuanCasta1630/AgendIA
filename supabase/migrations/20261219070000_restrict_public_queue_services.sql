drop policy if exists "Active queue services are publicly readable" on public.queue_services;
drop policy if exists "Active arrival queues are publicly readable" on public.queue_services;

create policy "Active arrival queues are publicly readable"
  on public.queue_services for select to anon, authenticated
  using (is_active = true and is_public = true and queue_mode = 'arrival');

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