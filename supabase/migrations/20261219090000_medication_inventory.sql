create table if not exists public.medication_inventory (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  generic_name text,
  presentation text,
  aliases text[] not null default '{}',
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true
);

create index if not exists medication_inventory_active_name_idx
  on public.medication_inventory (lower(name))
  where is_active = true;

alter table public.medication_inventory enable row level security;
revoke all on table public.medication_inventory from anon, authenticated;
grant all on table public.medication_inventory to service_role;

create or replace function public.search_medication_availability(p_query text)
returns table (
  name text,
  generic_name text,
  presentation text,
  available boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with query_value as (
    select translate(
      lower(trim(coalesce(p_query, ''))),
      'áéíóúüñ',
      'aeiouun'
    ) as value
  )
  select
    medication.name,
    medication.generic_name,
    medication.presentation,
    medication.stock_quantity > 0 as available
  from public.medication_inventory as medication
  cross join query_value
  where medication.is_active
    and length(query_value.value) between 2 and 100
    and (
      position(query_value.value in translate(lower(medication.name), 'áéíóúüñ', 'aeiouun')) > 0
      or position(query_value.value in translate(lower(coalesce(medication.generic_name, '')), 'áéíóúüñ', 'aeiouun')) > 0
      or position(query_value.value in translate(lower(coalesce(medication.presentation, '')), 'áéíóúüñ', 'aeiouun')) > 0
      or exists (
        select 1
        from unnest(medication.aliases) as alias_value(value)
        where position(query_value.value in translate(lower(alias_value.value), 'áéíóúüñ', 'aeiouun')) > 0
      )
    )
  order by
    case
      when translate(lower(medication.name), 'áéíóúüñ', 'aeiouun') = query_value.value then 0
      when translate(lower(coalesce(medication.generic_name, '')), 'áéíóúüñ', 'aeiouun') = query_value.value then 1
      else 2
    end,
    medication.name,
    medication.presentation
  limit 5;
$$;

revoke all on function public.search_medication_availability(text) from public, anon, authenticated;
grant execute on function public.search_medication_availability(text) to service_role;

notify pgrst, 'reload schema';
