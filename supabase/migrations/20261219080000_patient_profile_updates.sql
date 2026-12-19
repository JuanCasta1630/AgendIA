create or replace function public.update_patient_profile(
  p_user_id uuid,
  p_full_name text,
  p_document_type text,
  p_document_number text,
  p_phone text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_customer_id uuid;
  existing_auth_user_id uuid;
begin
  if char_length(trim(p_full_name)) < 2 or char_length(trim(p_full_name)) > 120 then
    raise exception 'Invalid patient name';
  end if;
  if p_document_type not in ('CC', 'CE', 'TI', 'PA', 'PPT') then
    raise exception 'Invalid document type';
  end if;
  if char_length(trim(p_document_number)) < 4 or char_length(trim(p_document_number)) > 20 then
    raise exception 'Invalid document number';
  end if;
  if char_length(trim(p_phone)) < 7 or char_length(trim(p_phone)) > 24 then
    raise exception 'Invalid phone';
  end if;

  update public.profiles
    set full_name = trim(p_full_name),
        document_type = p_document_type,
        document_number = upper(regexp_replace(trim(p_document_number), '[.[:space:]-]', '', 'g')),
        phone = trim(p_phone)
    where user_id = p_user_id and role = 'patient';

  if not found then
    raise exception 'Patient profile not found';
  end if;

  select id, auth_user_id
    into existing_customer_id, existing_auth_user_id
    from public.customers
    where auth_user_id = p_user_id
    limit 1;

  if existing_customer_id is null then
    select id, auth_user_id
      into existing_customer_id, existing_auth_user_id
      from public.customers
      where document_type = p_document_type
        and document_number = upper(regexp_replace(trim(p_document_number), '[.[:space:]-]', '', 'g'))
      limit 1;
  end if;

  if existing_customer_id is not null then
    if existing_auth_user_id is not null and existing_auth_user_id <> p_user_id then
      raise exception 'Document is linked to another account';
    end if;

    update public.customers
      set full_name = trim(p_full_name),
          document_type = p_document_type,
          document_number = upper(regexp_replace(trim(p_document_number), '[.[:space:]-]', '', 'g')),
          phone = trim(p_phone),
          auth_user_id = p_user_id
      where id = existing_customer_id;
  else
    insert into public.customers (full_name, document_type, document_number, phone, auth_user_id)
    values (
      trim(p_full_name),
      p_document_type,
      upper(regexp_replace(trim(p_document_number), '[.[:space:]-]', '', 'g')),
      trim(p_phone),
      p_user_id
    );
  end if;
end;
$$;

revoke all on function public.update_patient_profile(uuid, text, text, text, text) from public;
grant execute on function public.update_patient_profile(uuid, text, text, text, text) to service_role;
