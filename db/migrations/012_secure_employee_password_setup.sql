-- Employee passwords belong only in Supabase Auth. The application must never
-- keep plaintext copies or custom invitation tokens in public tables.

update public.employees
set
  temporary_password = null,
  invite_token = null
where temporary_password is not null
   or invite_token is not null;

alter table public.employees
  drop column if exists temporary_password,
  drop column if exists invite_token;
