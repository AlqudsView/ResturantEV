create or replace function public.complete_owner_signup(
  p_company_name text,
  p_full_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_org_id uuid;
  v_base_slug text;
  v_slug text;
  v_suffix integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.';
  end if;

  if exists (select 1 from public.profiles where id = v_user_id) then
    raise exception 'This account already has a profile.';
  end if;

  if length(trim(p_company_name)) < 2 then
    raise exception 'Company name is required.';
  end if;

  if length(trim(p_full_name)) < 2 then
    raise exception 'Full name is required.';
  end if;

  v_base_slug := lower(regexp_replace(trim(p_company_name), '[^a-zA-Z0-9]+', '-', 'g'));
  v_base_slug := trim(both '-' from v_base_slug);

  if v_base_slug = '' then
    v_base_slug := 'restaurant';
  end if;

  v_slug := v_base_slug;
  while exists (select 1 from public.organizations where slug = v_slug) loop
    v_suffix := v_suffix + 1;
    v_slug := v_base_slug || '-' || v_suffix::text;
  end loop;

  insert into public.organizations (name, slug)
  values (trim(p_company_name), v_slug)
  returning id into v_org_id;

  insert into public.profiles (
    id,
    organization_id,
    full_name,
    role,
    active
  ) values (
    v_user_id,
    v_org_id,
    trim(p_full_name),
    'org_owner',
    true
  );

  insert into public.audit_logs (
    organization_id,
    actor_profile_id,
    action,
    entity_type,
    entity_id,
    metadata
  ) values (
    v_org_id,
    v_user_id,
    'owner_signup',
    'organization',
    v_org_id,
    jsonb_build_object('source', 'public_signup')
  );

  return v_org_id;
end;
$$;

grant execute on function public.complete_owner_signup(text, text) to authenticated;
