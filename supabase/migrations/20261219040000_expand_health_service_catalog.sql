alter table public.services
  add column if not exists category text not null default 'Consulta externa';

alter table public.queue_services
  add column if not exists queue_mode text not null default 'arrival',
  add column if not exists is_public boolean not null default true;

alter table public.queue_services
  drop constraint if exists queue_services_queue_mode_check;

alter table public.queue_services
  add constraint queue_services_queue_mode_check
  check (queue_mode in ('arrival', 'priority'));

insert into public.services (id, name, duration_minutes, is_active, category)
values
  ('a1000000-0000-4000-8000-000000000001', 'Consulta de medicina general', 30, true, 'Medicina general'),
  ('a1000000-0000-4000-8000-000000000002', 'Consulta prioritaria programada', 20, true, 'Medicina general'),
  ('a1000000-0000-4000-8000-000000000003', 'Control de enfermedad crónica', 30, true, 'Medicina general'),
  ('a1000000-0000-4000-8000-000000000004', 'Pediatría', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000005', 'Ginecología', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000006', 'Medicina interna', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000007', 'Dermatología', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000008', 'Cardiología', 40, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000009', 'Oftalmología', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000010', 'Ortopedia', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000011', 'Neurología', 40, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000012', 'Otorrinolaringología', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000013', 'Urología', 30, true, 'Especialidades'),
  ('a1000000-0000-4000-8000-000000000014', 'Psiquiatría', 50, true, 'Salud mental'),
  ('a1000000-0000-4000-8000-000000000015', 'Psicología', 50, true, 'Salud mental'),
  ('a1000000-0000-4000-8000-000000000016', 'Valoración odontológica', 30, true, 'Odontología'),
  ('a1000000-0000-4000-8000-000000000017', 'Limpieza dental', 45, true, 'Odontología'),
  ('a1000000-0000-4000-8000-000000000018', 'Operatoria dental', 45, true, 'Odontología'),
  ('a1000000-0000-4000-8000-000000000019', 'Endodoncia', 60, true, 'Odontología'),
  ('a1000000-0000-4000-8000-000000000020', 'Ortodoncia', 45, true, 'Odontología'),
  ('a1000000-0000-4000-8000-000000000021', 'Ecografía', 30, true, 'Diagnóstico e imágenes'),
  ('a1000000-0000-4000-8000-000000000022', 'Radiografía', 20, true, 'Diagnóstico e imágenes'),
  ('a1000000-0000-4000-8000-000000000023', 'Resonancia magnética', 45, true, 'Diagnóstico e imágenes'),
  ('a1000000-0000-4000-8000-000000000024', 'Tomografía (TAC)', 30, true, 'Diagnóstico e imágenes'),
  ('a1000000-0000-4000-8000-000000000025', 'Mamografía', 30, true, 'Diagnóstico e imágenes'),
  ('a1000000-0000-4000-8000-000000000026', 'Electrocardiograma', 20, true, 'Diagnóstico y pruebas'),
  ('a1000000-0000-4000-8000-000000000027', 'Prueba de esfuerzo', 60, true, 'Diagnóstico y pruebas'),
  ('a1000000-0000-4000-8000-000000000028', 'Fisioterapia', 45, true, 'Terapias y rehabilitación'),
  ('a1000000-0000-4000-8000-000000000029', 'Fonoaudiología', 45, true, 'Terapias y rehabilitación'),
  ('a1000000-0000-4000-8000-000000000030', 'Terapia ocupacional', 45, true, 'Terapias y rehabilitación'),
  ('a1000000-0000-4000-8000-000000000031', 'Terapia respiratoria', 45, true, 'Terapias y rehabilitación'),
  ('a1000000-0000-4000-8000-000000000032', 'Nutrición', 45, true, 'Terapias y rehabilitación'),
  ('a1000000-0000-4000-8000-000000000033', 'Biopsia', 45, true, 'Procedimientos ambulatorios'),
  ('a1000000-0000-4000-8000-000000000034', 'Endoscopia', 45, true, 'Procedimientos ambulatorios'),
  ('a1000000-0000-4000-8000-000000000035', 'Colonoscopia', 60, true, 'Procedimientos ambulatorios'),
  ('a1000000-0000-4000-8000-000000000036', 'Valoración preanestésica', 30, true, 'Procedimientos ambulatorios'),
  ('a1000000-0000-4000-8000-000000000037', 'Control prenatal', 30, true, 'Promoción y prevención'),
  ('a1000000-0000-4000-8000-000000000038', 'Planificación familiar', 30, true, 'Promoción y prevención'),
  ('a1000000-0000-4000-8000-000000000039', 'Citología', 20, true, 'Promoción y prevención'),
  ('a1000000-0000-4000-8000-000000000040', 'Crecimiento y desarrollo', 30, true, 'Promoción y prevención'),
  ('a1000000-0000-4000-8000-000000000041', 'Tamizaje preventivo', 30, true, 'Promoción y prevención'),
  ('a1000000-0000-4000-8000-000000000042', 'Optometría', 30, true, 'Salud visual y auditiva'),
  ('a1000000-0000-4000-8000-000000000043', 'Audiometría', 30, true, 'Salud visual y auditiva')
on conflict (id) do update
  set name = excluded.name,
      duration_minutes = excluded.duration_minutes,
      is_active = excluded.is_active,
      category = excluded.category;

insert into public.queue_services (id, code, name, description, queue_mode, is_public, is_active)
values
  ('b2000000-0000-4000-8000-000000000001', 'FAR', 'Farmacia', 'Turno para reclamar medicamentos autorizados.', 'arrival', true, true),
  ('b2000000-0000-4000-8000-000000000002', 'LAB', 'Laboratorio: toma de muestras', 'Turno de llegada para toma de muestras habilitadas; consulta preparación y horarios antes de asistir.', 'arrival', true, true),
  ('b2000000-0000-4000-8000-000000000003', 'ORI', 'Orientación', 'Información y orientación general en recepción.', 'arrival', true, true),
  ('b2000000-0000-4000-8000-000000000004', 'TRA', 'Autorizaciones y trámites', 'Radicación de solicitudes, certificaciones y trámites administrativos.', 'arrival', true, true),
  ('b2000000-0000-4000-8000-000000000005', 'VAC', 'Vacunación', 'Turno de llegada para jornadas y servicios de vacunación habilitados.', 'arrival', true, true),
  ('b2000000-0000-4000-8000-000000000006', 'CAJ', 'Facturación y caja', 'Pago de cuotas moderadoras, copagos y otros servicios.', 'arrival', true, true),
  ('b2000000-0000-4000-8000-000000000007', 'ADM', 'Admisiones', 'Registro y admisión presencial de pacientes.', 'arrival', true, true)
on conflict (id) do update
  set code = excluded.code,
      name = excluded.name,
      description = excluded.description,
      queue_mode = excluded.queue_mode,
      is_public = excluded.is_public,
      is_active = excluded.is_active;

drop policy if exists "Active queue services are publicly readable" on public.queue_services;
create policy "Active arrival queues are publicly readable"
  on public.queue_services for select to anon, authenticated
  using (is_active = true and is_public = true and queue_mode = 'arrival');
