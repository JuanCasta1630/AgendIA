insert into public.services (id, name, duration_minutes, is_active)
values
  ('a1000000-0000-4000-8000-000000000001', 'Consulta general', 30, true),
  ('a1000000-0000-4000-8000-000000000002', 'Especialidad médica', 30, true),
  ('a1000000-0000-4000-8000-000000000003', 'Psicología', 50, true),
  ('a1000000-0000-4000-8000-000000000004', 'Odontología', 45, true),
  ('a1000000-0000-4000-8000-000000000005', 'Nutrición', 45, true),
  ('a1000000-0000-4000-8000-000000000006', 'Optometría', 30, true),
  ('a1000000-0000-4000-8000-000000000007', 'Vacunación', 15, true)
on conflict (id) do update
  set name = excluded.name,
      duration_minutes = excluded.duration_minutes,
      is_active = excluded.is_active;