create or replace function public.bootstrap_restaurant_starter_data(
  p_organization_id uuid,
  p_created_by uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_branch_id uuid;
  v_cashier_position_id uuid;
  v_waiter_position_id uuid;
  v_cash_close_ref_id uuid;
  v_service_ref_id uuid;
  v_order_ref_id uuid;
  v_scale_id uuid;
  v_cash_category_id uuid;
  v_order_category_id uuid;
  v_service_category_id uuid;
  v_cycle_id uuid;
begin
  if exists (
    select 1 from public.branches where organization_id = p_organization_id
  ) then
    return;
  end if;

  insert into public.branches (organization_id, name_ar, city, location)
  values (p_organization_id, 'الفرع الرئيسي', 'عمان', 'غير محدد')
  returning id into v_branch_id;

  insert into public.positions (organization_id, name_ar, department, description_ar)
  values (p_organization_id, 'كاشير', 'الكاشير', 'مسؤول عن دقة الكاش وإدخال الطلبات.')
  returning id into v_cashier_position_id;

  insert into public.positions (organization_id, name_ar, department, description_ar)
  values (p_organization_id, 'ويتر', 'الصالة والخدمة', 'مسؤول عن استقبال وخدمة الزبائن.')
  returning id into v_waiter_position_id;

  insert into public.reference_sources (
    organization_id,
    title,
    type,
    description,
    source_owner,
    version,
    effective_date,
    created_by
  )
  values
    (p_organization_id, 'SOP إغلاق الكاش', 'Internal SOP', 'خطوات إغلاق الكاش والمطابقة في نهاية الشفت.', 'الإدارة التشغيلية', '1.0', current_date, p_created_by),
    (p_organization_id, 'SOP استقبال الزبائن', 'Customer service policy', 'معايير الترحيب وخدمة الضيف.', 'إدارة الخدمة', '1.0', current_date, p_created_by),
    (p_organization_id, 'SOP دقة الطلبات', 'Branch operation rules', 'تعليمات مراجعة الطلب قبل تثبيته أو إرساله للمطبخ.', 'إدارة الفروع', '1.0', current_date, p_created_by);

  select id into v_cash_close_ref_id
  from public.reference_sources
  where organization_id = p_organization_id and title = 'SOP إغلاق الكاش'
  limit 1;

  select id into v_service_ref_id
  from public.reference_sources
  where organization_id = p_organization_id and title = 'SOP استقبال الزبائن'
  limit 1;

  select id into v_order_ref_id
  from public.reference_sources
  where organization_id = p_organization_id and title = 'SOP دقة الطلبات'
  limit 1;

  insert into public.answer_scales (
    organization_id,
    name,
    labels,
    min_value,
    max_value
  )
  values (
    p_organization_id,
    'مقياس التكرار',
    '[{"value":1,"label":"أبداً"},{"value":2,"label":"نادراً"},{"value":3,"label":"أحياناً"},{"value":4,"label":"غالباً"},{"value":5,"label":"دائماً"}]'::jsonb,
    1,
    5
  )
  returning id into v_scale_id;

  insert into public.evaluation_categories (
    organization_id,
    position_id,
    name_ar,
    weight
  )
  values
    (p_organization_id, v_cashier_position_id, 'دقة الكاش', 1),
    (p_organization_id, v_cashier_position_id, 'إدخال الطلبات', 1),
    (p_organization_id, v_waiter_position_id, 'استقبال الزبائن', 1);

  select id into v_cash_category_id
  from public.evaluation_categories
  where organization_id = p_organization_id
    and position_id = v_cashier_position_id
    and name_ar = 'دقة الكاش'
  limit 1;

  select id into v_order_category_id
  from public.evaluation_categories
  where organization_id = p_organization_id
    and position_id = v_cashier_position_id
    and name_ar = 'إدخال الطلبات'
  limit 1;

  select id into v_service_category_id
  from public.evaluation_categories
  where organization_id = p_organization_id
    and position_id = v_waiter_position_id
    and name_ar = 'استقبال الزبائن'
  limit 1;

  insert into public.questions (
    organization_id,
    position_id,
    category_id,
    question_text_ar,
    answer_scale_id,
    weight,
    reference_id,
    reference_note,
    requires_example_on_high_score,
    requires_note_on_low_score,
    risk_flag_threshold,
    evaluation_purpose,
    risk_signal_low,
    admin_recommendation_logic,
    created_by
  )
  values
    (
      p_organization_id,
      v_cashier_position_id,
      v_cash_category_id,
      'بسكّر الكاش بنهاية الشفت بدون نقص أو زيادة.',
      v_scale_id,
      2,
      v_cash_close_ref_id,
      'مطابقة الكاش نهاية الشفت.',
      true,
      true,
      2,
      'قياس دقة إغلاق الكاش.',
      'احتمال وجود أخطاء مالية أو ضعف في المطابقة.',
      'راجع تدريب إغلاق الكاش وراقب أول ثلاث شفتات.',
      p_created_by
    ),
    (
      p_organization_id,
      v_cashier_position_id,
      v_order_category_id,
      'بتأكد من الطلب قبل ما أثبّته على النظام.',
      v_scale_id,
      2,
      v_order_ref_id,
      'مراجعة الطلب قبل التثبيت.',
      false,
      true,
      2,
      'قياس دقة إدخال الطلبات.',
      'أخطاء متكررة في الطلبات قد تؤثر على الخدمة.',
      'نفّذ تدريب دقة الطلبات مع سيناريوهات وقت الذروة.',
      p_created_by
    ),
    (
      p_organization_id,
      v_waiter_position_id,
      v_service_category_id,
      'بستقبل الزبون بطريقة محترمة ولطيفة.',
      v_scale_id,
      1.5,
      v_service_ref_id,
      'معيار الترحيب بالضيف.',
      true,
      false,
      2,
      'قياس جودة استقبال الضيف.',
      'استقبال ضعيف يقلل رضا الزبائن.',
      'درّب الموظف على جملة ترحيب واضحة ومتابعة أول الانطباع.',
      p_created_by
    );

  insert into public.evaluation_cycles (
    organization_id,
    branch_id,
    title,
    starts_at,
    ends_at,
    status,
    require_all_team_members,
    created_by
  )
  values (
    p_organization_id,
    v_branch_id,
    'تقييم الفريق الأول',
    now(),
    now() + interval '14 days',
    'active',
    true,
    p_created_by
  )
  returning id into v_cycle_id;

  perform public.refresh_team_report(v_cycle_id, v_branch_id);
end;
$$;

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
  v_existing_org_id uuid;
  v_base_slug text;
  v_slug text;
  v_suffix integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.';
  end if;

  select organization_id into v_existing_org_id
  from public.profiles
  where id = v_user_id
  limit 1;

  if v_existing_org_id is not null then
    return v_existing_org_id;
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

  perform public.bootstrap_restaurant_starter_data(v_org_id, v_user_id);

  return v_org_id;
end;
$$;

alter view public.employee_evaluation_assignments_safe set (security_invoker = true);
alter view public.employee_questions_safe set (security_invoker = true);
alter view public.questions_admin_view set (security_invoker = true);
alter view public.admin_evaluation_results set (security_invoker = true);
alter view public.admin_evaluation_answers set (security_invoker = true);

grant execute on function public.bootstrap_restaurant_starter_data(uuid, uuid) to authenticated;
grant execute on function public.complete_owner_signup(text, text) to authenticated;
