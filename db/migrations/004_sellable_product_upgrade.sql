alter table public.branches
  add column if not exists manager_name text,
  add column if not exists manager_email text,
  add column if not exists phone text,
  add column if not exists status text not null default 'active'
    check (status in ('active', 'inactive'));

update public.branches
set status = case when active then 'active' else 'inactive' end
where status is null;

alter table public.positions
  add column if not exists status text not null default 'active'
    check (status in ('active', 'inactive'));

update public.positions
set status = case when active then 'active' else 'inactive' end
where status is null;

alter table public.reference_sources
  add column if not exists title_ar text,
  add column if not exists title_en text,
  add column if not exists category text,
  add column if not exists default_weight numeric not null default 1 check (default_weight > 0),
  add column if not exists applies_to_position_id uuid references public.positions(id) on delete set null,
  add column if not exists status text not null default 'active'
    check (status in ('active', 'inactive'));

update public.reference_sources
set title_ar = coalesce(title_ar, title),
    status = case when active then 'active' else 'inactive' end
where title_ar is null or status is null;

alter table public.questions
  add column if not exists answer_type text not null default 'rating_1_5'
    check (answer_type in ('rating_1_5', 'yes_no', 'text')),
  add column if not exists required boolean not null default true,
  add column if not exists sort_order integer not null default 100,
  add column if not exists status text not null default 'active'
    check (status in ('active', 'inactive'));

update public.questions
set status = case when active then 'active' else 'inactive' end
where status is null;

alter table public.evaluation_cycles
  add column if not exists name text,
  add column if not exists start_date date,
  add column if not exists end_date date,
  add column if not exists position_id uuid references public.positions(id) on delete set null,
  add column if not exists notes text;

update public.evaluation_cycles
set name = coalesce(name, title),
    start_date = coalesce(start_date, starts_at::date),
    end_date = coalesce(end_date, ends_at::date)
where name is null or start_date is null or end_date is null;

alter table public.employees
  add column if not exists status text not null default 'active'
    check (status in ('active', 'inactive')),
  add column if not exists temporary_password text,
  add column if not exists invite_token text;

update public.employees
set status = case when active then 'active' else 'inactive' end
where status is null;

create table if not exists public.organization_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  organization_name text not null,
  logo_url text,
  default_language text not null default 'ar',
  timezone text not null default 'Asia/Amman',
  brand_color text not null default '#546a36',
  allow_employee_comments boolean not null default true,
  require_all_questions boolean not null default true,
  show_score_to_employee boolean not null default false,
  report_visibility text not null default 'admin_only'
    check (report_visibility in ('admin_only', 'manager_and_admin', 'employee_after_review')),
  evaluation_scale_labels jsonb not null default
    '[{"value":1,"label":"ضعيف جداً"},{"value":2,"label":"ضعيف"},{"value":3,"label":"مقبول"},{"value":4,"label":"جيد"},{"value":5,"label":"ممتاز"}]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.organization_settings (organization_id, organization_name, timezone, brand_color)
select id, name, timezone, coalesce(primary_color, '#546a36')
from public.organizations
on conflict (organization_id) do nothing;

create table if not exists public.manager_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  reviewer_profile_id uuid references public.profiles(id) on delete set null,
  manager_ratings jsonb not null default '{}'::jsonb,
  comments text,
  improvement_plan text,
  final_recommendation text not null default 'train'
    check (final_recommendation in ('keep', 'train', 'promote', 'warning', 'reassign')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (evaluation_id)
);

create index if not exists manager_reviews_org_evaluation_idx
  on public.manager_reviews (organization_id, evaluation_id);

create trigger organization_settings_updated_at
before update on public.organization_settings
for each row execute function public.set_updated_at();

create trigger manager_reviews_updated_at
before update on public.manager_reviews
for each row execute function public.set_updated_at();

alter table public.organization_settings enable row level security;
alter table public.manager_reviews enable row level security;

drop policy if exists organization_settings_admin_read on public.organization_settings;
create policy organization_settings_admin_read on public.organization_settings
for select using (public.is_admin_for_org(organization_id));

drop policy if exists organization_settings_admin_write on public.organization_settings;
create policy organization_settings_admin_write on public.organization_settings
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

drop policy if exists manager_reviews_admin_read on public.manager_reviews;
create policy manager_reviews_admin_read on public.manager_reviews
for select using (public.is_admin_for_org(organization_id));

drop policy if exists manager_reviews_admin_write on public.manager_reviews;
create policy manager_reviews_admin_write on public.manager_reviews
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

grant select, insert, update, delete on public.organization_settings to authenticated;
grant select, insert, update, delete on public.manager_reviews to authenticated;

create or replace view public.evaluation_references
with (security_invoker = true)
as
select
  id,
  organization_id as org_id,
  organization_id,
  coalesce(title_ar, title) as title_ar,
  title_en,
  description,
  coalesce(category, type) as category,
  default_weight,
  applies_to_position_id,
  status,
  active,
  created_at,
  updated_at
from public.reference_sources;

create or replace view public.evaluation_assignments
with (security_invoker = true)
as
select
  id,
  organization_id as org_id,
  organization_id,
  employee_id,
  cycle_id,
  branch_id,
  position_id,
  case
    when review_status = 'approved' then 'manager_reviewed'
    when status = 'submitted' then 'submitted'
    when status = 'in_progress' then 'in_progress'
    else 'pending'
  end as status,
  created_at as assigned_at,
  submitted_at
from public.evaluations;

create or replace view public.evaluation_responses
with (security_invoker = true)
as
select
  id,
  organization_id as org_id,
  organization_id,
  evaluation_id as assignment_id,
  evaluation_id,
  question_id,
  score as answer_value,
  note,
  example_text,
  created_at,
  updated_at
from public.evaluation_answers;

create or replace view public.evaluation_scores
with (security_invoker = true)
as
select
  id,
  organization_id as org_id,
  organization_id,
  id as assignment_id,
  employee_id,
  cycle_id,
  branch_id,
  position_id,
  total_score,
  score_percentage,
  risk_level as score_label,
  created_at,
  updated_at
from public.evaluations
where status = 'submitted';

grant select on public.evaluation_references to authenticated;
grant select on public.evaluation_assignments to authenticated;
grant select on public.evaluation_responses to authenticated;
grant select on public.evaluation_scores to authenticated;

create or replace function public.score_label_from_percentage(p_percentage numeric)
returns text
language sql
immutable
as $$
  select case
    when p_percentage >= 90 then 'ممتاز'
    when p_percentage >= 75 then 'جيد جداً'
    when p_percentage >= 60 then 'مقبول ويحتاج تطوير'
    else 'يحتاج خطة تحسين'
  end
$$;

create or replace function public.seed_restaurant_defaults(
  p_organization_id uuid,
  p_created_by uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scale_id uuid;
  v_position record;
  v_reference record;
  v_position_id uuid;
  v_reference_id uuid;
  v_category_id uuid;
  v_questions text[];
  v_question text;
  v_sort integer;
begin
  insert into public.organization_settings (organization_id, organization_name)
  select o.id, o.name
  from public.organizations o
  where o.id = p_organization_id
  on conflict (organization_id) do nothing;

  select id into v_scale_id
  from public.answer_scales
  where organization_id = p_organization_id
  order by created_at
  limit 1;

  if v_scale_id is null then
    insert into public.answer_scales (organization_id, name, labels, min_value, max_value)
    values (
      p_organization_id,
      'مقياس التقييم الافتراضي',
      '[{"value":1,"label":"ضعيف جداً"},{"value":2,"label":"ضعيف"},{"value":3,"label":"مقبول"},{"value":4,"label":"جيد"},{"value":5,"label":"ممتاز"}]'::jsonb,
      1,
      5
    )
    returning id into v_scale_id;
  end if;

  for v_position in
    select * from (values
      ('كاشير', 'الكاشير'),
      ('ويتر', 'الصالة والخدمة'),
      ('شيف', 'المطبخ'),
      ('مساعد شيف', 'المطبخ'),
      ('مدير فرع', 'الإدارة'),
      ('موظف استقبال', 'الصالة والخدمة'),
      ('عامل نظافة', 'النظافة'),
      ('محاسب', 'الإدارة'),
      ('مسؤول مخزن', 'المخزون'),
      ('مشرف شفت', 'الإدارة')
    ) as p(name_ar, department)
  loop
    if not exists (
      select 1 from public.positions
      where organization_id = p_organization_id
        and name_ar = v_position.name_ar
    ) then
      insert into public.positions (organization_id, name_ar, department, status, active)
      values (p_organization_id, v_position.name_ar, v_position.department, 'active', true);
    end if;
  end loop;

  for v_reference in
    select * from (values
      ('الالتزام والحضور', 'السلوك والانضباط'),
      ('النظافة الشخصية', 'النظافة'),
      ('السلامة الغذائية', 'المطبخ'),
      ('خدمة العملاء', 'الخدمة'),
      ('سرعة الخدمة', 'الخدمة'),
      ('دقة الطلبات', 'التشغيل'),
      ('دقة الكاش', 'الكاشير'),
      ('جودة التحضير', 'المطبخ'),
      ('الالتزام بالوصفات', 'المطبخ'),
      ('معرفة المنيو', 'الخدمة'),
      ('العمل الجماعي', 'الفريق'),
      ('التواصل', 'الفريق'),
      ('حل المشاكل', 'الإدارة'),
      ('العمل تحت الضغط', 'التشغيل'),
      ('القيادة', 'الإدارة'),
      ('إدارة الشفت', 'الإدارة'),
      ('الالتزام بالسياسات', 'السياسات'),
      ('المبادرة والتطور', 'التطوير')
    ) as r(title_ar, category)
  loop
    if not exists (
      select 1 from public.reference_sources
      where organization_id = p_organization_id
        and coalesce(title_ar, title) = v_reference.title_ar
    ) then
      insert into public.reference_sources (
        organization_id,
        title,
        title_ar,
        type,
        category,
        description,
        default_weight,
        status,
        active,
        created_by
      )
      values (
        p_organization_id,
        v_reference.title_ar,
        v_reference.title_ar,
        'evaluation_criteria',
        v_reference.category,
        v_reference.title_ar,
        1,
        'active',
        true,
        p_created_by
      );
    end if;
  end loop;

  for v_position in
    select * from (values
      ('كاشير', ARRAY[
        'هل تقوم بمراجعة الفواتير والمبالغ قبل إغلاق الطلب؟',
        'هل تنهي عملية الدفع بسرعة بدون أخطاء؟',
        'هل تتعامل مع العميل بهدوء واحترام حتى وقت الضغط؟',
        'هل تبلغ الإدارة فوراً عند وجود فرق في الصندوق؟',
        'هل تلتزم بسياسات الخصومات والإرجاع بدون اجتهاد شخصي؟',
        'هل تحافظ على ترتيب ونظافة منطقة الكاش؟',
        'هل تتأكد من تسليم الشفت والمبالغ بطريقة واضحة؟',
        'هل تستخدم نظام الكاشير/POS بثقة ودقة؟'
      ]::text[]),
      ('ويتر', ARRAY[
        'هل تستقبل الزبون بطريقة لبقة وسريعة؟',
        'هل تستطيع شرح الأصناف والمكونات للزبون؟',
        'هل تتأكد من الطلب قبل إرساله للمطبخ؟',
        'هل تتابع الطاولة بعد تقديم الطلب؟',
        'هل تتعامل مع شكاوى الزبائن بهدوء؟',
        'هل تقترح إضافات أو أصناف مناسبة بدون إزعاج الزبون؟',
        'هل تحافظ على نظافة الطاولات ومنطقة الخدمة؟',
        'هل تتعاون مع المطبخ والكاشير وقت الضغط؟'
      ]::text[]),
      ('شيف', ARRAY[
        'هل تلتزم بنفس الوصفة والمذاق في كل مرة؟',
        'هل تحافظ على نظافة محطة العمل أثناء الشفت؟',
        'هل تلتزم بغسل اليدين وتغيير القفازات عند الحاجة؟',
        'هل تلتزم بدرجات الحرارة والتخزين الآمن؟',
        'هل تنجز الطلبات ضمن الوقت المطلوب؟',
        'هل تلتزم بالكميات والportion المحدد؟',
        'هل تتأكد من جودة الطبق قبل خروجه؟',
        'هل تتعامل مع ضغط الطلبات بدون فوضى؟'
      ]::text[]),
      ('مساعد شيف', ARRAY[
        'هل تجهز المواد المطلوبة قبل وقت الذروة؟',
        'هل تلتزم بتعليمات الشيف أو المشرف؟',
        'هل تحافظ على نظافة الأدوات والمكان؟',
        'هل تتعامل مع المواد الغذائية بطريقة آمنة؟',
        'هل تساعد الفريق عند زيادة الضغط؟',
        'هل تبلغ عن النواقص أو التلف فوراً؟',
        'هل تتعلم المهام الجديدة بسرعة؟',
        'هل تلتزم بترتيب التخزين والتحضير؟'
      ]::text[]),
      ('مدير فرع', ARRAY[
        'هل توزع المهام بوضوح على الفريق؟',
        'هل تتابع أداء الموظفين خلال الشفت؟',
        'هل تتعامل مع شكاوى العملاء بطريقة احترافية؟',
        'هل تراقب النظافة وجودة الخدمة يومياً؟',
        'هل تراجع الكاش والمبيعات والنواقص بشكل منتظم؟',
        'هل تطبق السياسات بعدل على الجميع؟',
        'هل تعالج المشاكل قبل أن تكبر؟',
        'هل ترفع تقارير واضحة للإدارة؟'
      ]::text[]),
      ('عامل نظافة', ARRAY[
        'هل تلتزم بجدول التنظيف اليومي؟',
        'هل تحافظ على نظافة الحمامات والصالة والمداخل؟',
        'هل تستخدم أدوات التنظيف بطريقة آمنة؟',
        'هل تبلغ الإدارة عن أي عطل أو خطر في المكان؟',
        'هل تنجز مهام التنظيف بدون الحاجة للتذكير المستمر؟',
        'هل تتعاون مع الفريق عند الحاجة؟',
        'هل تلتزم بالمظهر والنظافة الشخصية؟',
        'هل تحافظ على ترتيب مستودع أدوات التنظيف؟'
      ]::text[])
    ) as q(position_name, questions)
  loop
    select id into v_position_id
    from public.positions
    where organization_id = p_organization_id
      and name_ar = v_position.position_name
    limit 1;

    if v_position_id is null then
      continue;
    end if;

    v_questions := v_position.questions;
    v_sort := 0;
    foreach v_question in array v_questions
    loop
      v_sort := v_sort + 10;

      select id into v_reference_id
      from public.reference_sources
      where organization_id = p_organization_id
      order by case
        when v_question like '%كاش%' and title_ar = 'دقة الكاش' then 0
        when v_question like '%نظافة%' and title_ar in ('النظافة الشخصية', 'السلامة الغذائية') then 0
        when v_question like '%زبون%' and title_ar = 'خدمة العملاء' then 0
        when v_question like '%ضغط%' and title_ar = 'العمل تحت الضغط' then 0
        when v_question like '%وصفة%' and title_ar = 'الالتزام بالوصفات' then 0
        else 1
      end, created_at
      limit 1;

      if v_reference_id is null then
        continue;
      end if;

      if not exists (
        select 1 from public.evaluation_categories
        where organization_id = p_organization_id
          and position_id = v_position_id
          and name_ar = 'التقييم العام'
      ) then
        insert into public.evaluation_categories (
          organization_id,
          position_id,
          name_ar,
          weight,
          active
        )
        values (
          p_organization_id,
          v_position_id,
          'التقييم العام',
          1,
          true
        );
      end if;

      select id into v_category_id
      from public.evaluation_categories
      where organization_id = p_organization_id
        and position_id = v_position_id
        and name_ar = 'التقييم العام'
      limit 1;

      if not exists (
        select 1 from public.questions
        where organization_id = p_organization_id
          and position_id = v_position_id
          and question_text_ar = v_question
      ) then
        insert into public.questions (
          organization_id,
          position_id,
          category_id,
          question_text_ar,
          answer_scale_id,
          weight,
          reference_id,
          reference_note,
          answer_type,
          required,
          sort_order,
          status,
          active,
          evaluation_purpose,
          risk_signal_low,
          admin_recommendation_logic,
          created_by
        )
        values (
          p_organization_id,
          v_position_id,
          v_category_id,
          v_question,
          v_scale_id,
          1,
          v_reference_id,
          'مرتبط بمعيار تقييم تشغيلي للمطاعم.',
          'rating_1_5',
          true,
          v_sort,
          'active',
          true,
          'قياس أداء الموظف حسب متطلبات المنصب.',
          'درجة منخفضة تشير إلى حاجة متابعة أو تدريب.',
          'راجع المعيار مع الموظف وحدد خطة تدريب قصيرة.',
          p_created_by
        );
      end if;
    end loop;
  end loop;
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
    perform public.seed_restaurant_defaults(v_existing_org_id, v_user_id);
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

  perform public.seed_restaurant_defaults(v_org_id, v_user_id);
  return v_org_id;
end;
$$;

grant execute on function public.seed_restaurant_defaults(uuid, uuid) to authenticated;
grant execute on function public.complete_owner_signup(text, text) to authenticated;

create or replace view public.employee_evaluation_assignments_safe
as
select
  e.id,
  e.organization_id,
  e.employee_id,
  e.position_id,
  ec.title,
  e.status,
  b.name_ar as branch_name,
  p.name_ar as position_name,
  ec.starts_at,
  ec.ends_at,
  ec.status as cycle_status,
  e.submitted_at,
  e.created_at
from public.evaluations e
join public.employees emp on emp.id = e.employee_id
join public.evaluation_cycles ec on ec.id = e.cycle_id
join public.branches b on b.id = e.branch_id
join public.positions p on p.id = e.position_id
where emp.profile_id = auth.uid()
  and emp.active = true
  and ec.status = 'active'
  and e.status in ('assigned', 'in_progress', 'submitted', 'reopened');

alter view public.employee_evaluation_assignments_safe set (security_invoker = false);

create or replace view public.employee_questions_safe
as
select
  q.id,
  q.organization_id,
  q.position_id,
  q.category_id,
  c.name_ar as category_name,
  q.question_text_ar,
  q.answer_type,
  s.labels
from public.questions q
join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
join public.evaluation_categories c on c.id = q.category_id and c.active = true
join public.answer_scales s on s.id = q.answer_scale_id
where q.active = true
  and q.approval_status = 'approved'
  and q.reference_id is not null
  and exists (
    select 1
    from public.evaluations e
    join public.employees emp on emp.id = e.employee_id
    join public.evaluation_cycles ec on ec.id = e.cycle_id
    where emp.profile_id = auth.uid()
      and emp.active = true
      and e.position_id = q.position_id
      and e.status in ('assigned', 'in_progress', 'reopened')
      and ec.status = 'active'
  );

alter view public.employee_questions_safe set (security_invoker = false);

create or replace view public.evaluation_scores
with (security_invoker = true)
as
select
  id,
  organization_id as org_id,
  organization_id,
  id as assignment_id,
  employee_id,
  cycle_id,
  branch_id,
  position_id,
  total_score,
  score_percentage,
  public.score_label_from_percentage(score_percentage) as score_label,
  created_at,
  updated_at
from public.evaluations
where status = 'submitted'
  and public.is_admin_for_org(organization_id, branch_id);

create or replace function public.submit_employee_evaluation(p_evaluation_id uuid, p_answers jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_evaluation public.evaluations%rowtype;
  v_cycle_status text;
  v_expected_count integer;
  v_submitted_count integer;
  v_percentage numeric;
  v_overconfidence boolean;
begin
  select e.* into v_evaluation
  from public.evaluations e
  join public.employees emp on emp.id = e.employee_id
  where e.id = p_evaluation_id
    and emp.profile_id = auth.uid()
    and emp.active = true
  for update;

  if v_evaluation.id is null then
    raise exception 'Evaluation not found or not assigned to current employee.';
  end if;

  select status into v_cycle_status
  from public.evaluation_cycles
  where id = v_evaluation.cycle_id;

  if v_cycle_status <> 'active' then
    raise exception 'This evaluation cycle is not active.';
  end if;

  if v_evaluation.status = 'submitted' then
    raise exception 'Evaluation already submitted.';
  end if;

  if v_evaluation.status not in ('assigned', 'in_progress', 'reopened') then
    raise exception 'Evaluation is not open for submission.';
  end if;

  create temporary table tmp_answers (
    question_id uuid primary key,
    score integer not null,
    note text,
    example_text text
  ) on commit drop;

  insert into tmp_answers (question_id, score, note, example_text)
  select question_id, score, nullif(trim(note), ''), nullif(trim(example_text), '')
  from jsonb_to_recordset(p_answers) as x(
    question_id uuid,
    score integer,
    note text,
    example_text text
  );

  select count(*) into v_expected_count
  from public.questions q
  join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
  where q.organization_id = v_evaluation.organization_id
    and q.position_id = v_evaluation.position_id
    and q.active = true
    and q.approval_status = 'approved';

  select count(*) into v_submitted_count from tmp_answers;

  if v_expected_count = 0 or v_expected_count <> v_submitted_count then
    raise exception 'All approved reference-backed questions must be answered.';
  end if;

  if exists (
    select 1
    from tmp_answers ta
    left join public.questions q
      on q.id = ta.question_id
      and q.organization_id = v_evaluation.organization_id
      and q.position_id = v_evaluation.position_id
      and q.active = true
      and q.approval_status = 'approved'
    left join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
    where q.id is null or rs.id is null
  ) then
    raise exception 'Submitted answers include a question that is not approved or reference-backed.';
  end if;

  if exists (
    select 1
    from tmp_answers ta
    join public.questions q on q.id = ta.question_id
    where q.requires_note_on_low_score is true
      and q.risk_flag_threshold is not null
      and ta.score <= q.risk_flag_threshold
      and ta.note is null
  ) then
    raise exception 'Low-score required notes are missing.';
  end if;

  if exists (
    select 1
    from tmp_answers ta
    join public.questions q on q.id = ta.question_id
    join public.answer_scales s on s.id = q.answer_scale_id
    where q.requires_example_on_high_score is true
      and ta.score = s.max_value
      and ta.example_text is null
  ) then
    raise exception 'High-score required examples are missing.';
  end if;

  delete from public.evaluation_answers where evaluation_id = p_evaluation_id;

  insert into public.evaluation_answers (
    organization_id,
    evaluation_id,
    question_id,
    score,
    note,
    example_text
  )
  select
    v_evaluation.organization_id,
    p_evaluation_id,
    ta.question_id,
    ta.score,
    ta.note,
    ta.example_text
  from tmp_answers ta;

  select
    (sum(
      (
        case
          when q.is_reverse_question then (s.max_value + s.min_value - ta.score)
          else ta.score
        end
      )::numeric / s.max_value::numeric * q.weight
    ) / nullif(sum(q.weight), 0)) * 100
    into v_percentage
  from tmp_answers ta
  join public.questions q on q.id = ta.question_id
  join public.answer_scales s on s.id = q.answer_scale_id;

  select
    count(*) filter (where ta.score = s.max_value)::numeric / nullif(count(*), 0) > 0.85
    and count(*) filter (where ta.score = s.max_value and ta.example_text is null) > 0
    into v_overconfidence
  from tmp_answers ta
  join public.questions q on q.id = ta.question_id
  join public.answer_scales s on s.id = q.answer_scale_id;

  update public.evaluations
    set status = 'submitted',
        submitted_at = now(),
        total_score = round(v_percentage, 2),
        score_percentage = round(v_percentage, 2),
        risk_level = public.score_label_from_percentage(v_percentage),
        consistency_score = 100,
        overconfidence_flag = coalesce(v_overconfidence, false),
        review_status = 'submitted'
  where id = p_evaluation_id;

  insert into public.audit_logs (
    organization_id,
    actor_profile_id,
    action,
    entity_type,
    entity_id,
    metadata
  ) values (
    v_evaluation.organization_id,
    auth.uid(),
    'submit_evaluation',
    'evaluation',
    p_evaluation_id,
    jsonb_build_object('client_result_payload', false)
  );

  perform public.refresh_team_report(v_evaluation.cycle_id, v_evaluation.branch_id);
end;
$$;

grant select on public.employee_evaluation_assignments_safe,
  public.employee_questions_safe,
  public.evaluation_scores to authenticated;
grant execute on function public.submit_employee_evaluation(uuid, jsonb) to authenticated;
