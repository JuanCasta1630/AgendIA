alter table public.profiles
  alter column document_type drop not null,
  alter column document_number drop not null,
  alter column phone drop not null;

alter table public.profiles
  drop constraint if exists profiles_patient_identity_required;

alter table public.profiles
  add constraint profiles_patient_identity_required
  check (
    role = 'admin'
    or (
      document_type is not null
      and document_number is not null
      and phone is not null
    )
  );
