insert into public.profiles (
  user_id,
  full_name,
  role
)
select
  id,
  coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), split_part(email, '@', 1)),
  'admin'
from auth.users
where lower(email) = lower('CORREO_ADMINISTRADOR')
on conflict (user_id) do update
  set role = 'admin';
