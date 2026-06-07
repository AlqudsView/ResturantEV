create extension if not exists pgcrypto;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  logo_url text,
  primary_color text default '#546a36',
  timezone text not null default 'Asia/Amman',
  language text not null default 'ar',
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  full_name text,
  role text not null check (role in ('platform_owner','org_owner','admin','branch_manager','employee')),
  phone text,
  avatar_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name_ar text not null,
  name_en text,
  city text,
  location text,
  manager_profile_id uuid references public.profiles(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.positions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name_ar text not null,
  name_en text,
  department text not null,
  description_ar text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  branch_id uuid not null references public.branches(id) on delete restrict,
  position_id uuid not null references public.positions(id) on delete restrict,
  full_name text not null,
  phone text,
  email text,
  employment_status text not null default 'active' check (employment_status in ('active', 'inactive', 'archived')),
  start_date date,
  invite_status text not null default 'not_invited',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reference_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  type text not null,
  description text,
  source_owner text,
  version text,
  effective_date date,
  file_url text,
  external_url text,
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.evaluation_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  position_id uuid not null references public.positions(id) on delete cascade,
  name_ar text not null,
  name_en text,
  description_ar text,
  weight numeric not null default 1 check (weight > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.answer_scales (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  labels jsonb not null,
  min_value integer not null default 1,
  max_value integer not null default 5,
  created_at timestamptz not null default now(),
  check (min_value < max_value),
  check (jsonb_typeof(labels) = 'array')
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  position_id uuid not null references public.positions(id) on delete cascade,
  category_id uuid not null references public.evaluation_categories(id) on delete restrict,
  question_text_ar text not null,
  question_text_en text,
  answer_scale_id uuid not null references public.answer_scales(id) on delete restrict,
  weight numeric not null default 1 check (weight > 0 and weight <= 10),
  reference_id uuid not null references public.reference_sources(id) on delete restrict,
  reference_note text not null,
  question_type text not null default 'scale' check (question_type in ('scale', 'yes_no', 'text')),
  is_reverse_question boolean not null default false,
  requires_example_on_high_score boolean not null default false,
  requires_note_on_low_score boolean not null default false,
  risk_flag_threshold integer check (risk_flag_threshold between 1 and 5),
  evaluation_purpose text not null,
  risk_signal_low text not null,
  admin_recommendation_logic text not null,
  active boolean not null default true,
  version integer not null default 1 check (version > 0),
  approval_status text not null default 'approved' check (approval_status in ('draft', 'approved', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(trim(question_text_ar)) >= 8),
  check (length(trim(reference_note)) >= 3),
  check (length(trim(evaluation_purpose)) >= 5),
  check (length(trim(risk_signal_low)) >= 5),
  check (length(trim(admin_recommendation_logic)) >= 5)
);

create table public.evaluation_cycles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  title text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'active', 'closed', 'archived')),
  require_all_team_members boolean not null default true,
  allow_late_submission boolean not null default false,
  allow_employee_edit_until_submit boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  cycle_id uuid not null references public.evaluation_cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  position_id uuid not null references public.positions(id) on delete restrict,
  status text not null default 'assigned' check (status in ('assigned', 'in_progress', 'submitted', 'reopened')),
  started_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  total_score numeric,
  score_percentage numeric,
  risk_level text,
  consistency_score numeric,
  overconfidence_flag boolean not null default false,
  review_status text not null default 'not_submitted' check (review_status in ('not_submitted', 'submitted', 'under_review', 'approved', 'needs_manager_review', 'flagged', 'reopened')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cycle_id, employee_id)
);

create table public.evaluation_answers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  score integer not null check (score between 1 and 5),
  note text,
  example_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (evaluation_id, question_id)
);

create table public.team_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  cycle_id uuid not null references public.evaluation_cycles(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  status text not null default 'incomplete' check (status in ('incomplete', 'final')),
  completion_percentage numeric not null default 0,
  submitted_count integer not null default 0,
  required_count integer not null default 0,
  overall_score numeric,
  team_status text,
  strongest_categories jsonb,
  weakest_categories jsonb,
  position_analysis jsonb,
  risk_signals jsonb,
  recommended_training_plan text,
  operational_improvement_plan text,
  ai_summary text,
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  title text,
  body text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index branches_org_idx on public.branches (organization_id);
create index positions_org_idx on public.positions (organization_id);
create index employees_org_branch_position_idx on public.employees (organization_id, branch_id, position_id);
create index references_org_type_idx on public.reference_sources (organization_id, type);
create index categories_position_idx on public.evaluation_categories (position_id);
create index questions_org_position_category_ref_idx on public.questions (organization_id, position_id, category_id, reference_id) where active = true;
create index cycles_org_status_idx on public.evaluation_cycles (organization_id, status);
create index evaluations_org_cycle_employee_status_idx on public.evaluations (organization_id, cycle_id, employee_id, status);
create index evaluation_answers_evaluation_idx on public.evaluation_answers (evaluation_id);
create index team_reports_org_cycle_idx on public.team_reports (organization_id, cycle_id);
create index audit_logs_org_created_idx on public.audit_logs (organization_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organizations_updated_at before update on public.organizations for each row execute function public.set_updated_at();
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger branches_updated_at before update on public.branches for each row execute function public.set_updated_at();
create trigger positions_updated_at before update on public.positions for each row execute function public.set_updated_at();
create trigger employees_updated_at before update on public.employees for each row execute function public.set_updated_at();
create trigger reference_sources_updated_at before update on public.reference_sources for each row execute function public.set_updated_at();
create trigger evaluation_categories_updated_at before update on public.evaluation_categories for each row execute function public.set_updated_at();
create trigger questions_updated_at before update on public.questions for each row execute function public.set_updated_at();
create trigger evaluation_cycles_updated_at before update on public.evaluation_cycles for each row execute function public.set_updated_at();
create trigger evaluations_updated_at before update on public.evaluations for each row execute function public.set_updated_at();
create trigger evaluation_answers_updated_at before update on public.evaluation_answers for each row execute function public.set_updated_at();
create trigger team_reports_updated_at before update on public.team_reports for each row execute function public.set_updated_at();

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.active = true
$$;

create or replace function public.current_organization_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.organization_id from public.profiles p where p.id = auth.uid() and p.active = true
$$;

create or replace function public.is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_profile_role() = 'platform_owner', false)
$$;

create or replace function public.is_admin_for_org(p_organization_id uuid, p_branch_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_platform_owner() then true
    when public.current_profile_role() in ('org_owner', 'admin')
      then public.current_organization_id() = p_organization_id
    when public.current_profile_role() = 'branch_manager'
      then public.current_organization_id() = p_organization_id
        and p_branch_id is not null
        and exists (
          select 1
          from public.branches b
          where b.id = p_branch_id
            and b.manager_profile_id = auth.uid()
            and b.active = true
        )
    else false
  end
$$;

create or replace function public.enforce_reference_backed_question()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  reference_org uuid;
  reference_active boolean;
begin
  select rs.organization_id, rs.active
    into reference_org, reference_active
  from public.reference_sources rs
  where rs.id = new.reference_id;

  if reference_org is null then
    raise exception 'Every question must reference an existing source.';
  end if;

  if reference_org <> new.organization_id then
    raise exception 'Question reference must belong to the same organization.';
  end if;

  if reference_active is not true then
    raise exception 'Question reference must be active.';
  end if;

  if new.approval_status = 'approved' and new.active is true then
    if length(trim(new.evaluation_purpose)) < 5
      or length(trim(new.risk_signal_low)) < 5
      or length(trim(new.admin_recommendation_logic)) < 5 then
      raise exception 'Approved active questions require purpose, low-risk signal, and admin recommendation logic.';
    end if;
  end if;

  return new;
end;
$$;

create trigger questions_reference_required
before insert or update on public.questions
for each row execute function public.enforce_reference_backed_question();

create or replace view public.employee_evaluation_assignments_safe as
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
  e.submitted_at,
  e.created_at
from public.evaluations e
join public.employees emp on emp.id = e.employee_id
join public.evaluation_cycles ec on ec.id = e.cycle_id
join public.branches b on b.id = e.branch_id
join public.positions p on p.id = e.position_id
where emp.profile_id = auth.uid()
  and emp.active = true;

create or replace view public.employee_questions_safe as
select
  q.id,
  q.organization_id,
  q.position_id,
  q.category_id,
  c.name_ar as category_name,
  q.question_text_ar,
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
    where emp.profile_id = auth.uid()
      and e.position_id = q.position_id
      and e.status in ('assigned', 'in_progress', 'reopened')
  );

create or replace view public.questions_admin_view as
select
  q.id,
  q.organization_id,
  q.question_text_ar,
  p.name_ar as position_name,
  c.name_ar as category_name,
  rs.title as reference_title,
  rs.type as reference_type,
  q.weight,
  q.approval_status,
  q.active,
  q.version
from public.questions q
join public.positions p on p.id = q.position_id
join public.evaluation_categories c on c.id = q.category_id
join public.reference_sources rs on rs.id = q.reference_id
where public.is_admin_for_org(q.organization_id);

create or replace view public.admin_evaluation_results as
select
  e.id,
  e.organization_id,
  e.employee_id,
  emp.full_name as employee_name,
  b.name_ar as branch_name,
  p.name_ar as position_name,
  e.submitted_at,
  e.total_score,
  e.score_percentage,
  e.risk_level,
  e.consistency_score,
  e.overconfidence_flag,
  e.review_status,
  e.admin_notes
from public.evaluations e
join public.employees emp on emp.id = e.employee_id
join public.branches b on b.id = e.branch_id
join public.positions p on p.id = e.position_id
where e.status = 'submitted'
  and public.is_admin_for_org(e.organization_id, e.branch_id);

create or replace view public.admin_evaluation_answers as
select
  a.id,
  a.organization_id,
  a.evaluation_id,
  a.score,
  a.note,
  a.example_text,
  q.question_text_ar,
  c.name_ar as category_name,
  rs.title as reference_title,
  rs.type as reference_type,
  q.risk_signal_low,
  q.admin_recommendation_logic
from public.evaluation_answers a
join public.evaluations e on e.id = a.evaluation_id
join public.questions q on q.id = a.question_id
join public.evaluation_categories c on c.id = q.category_id
join public.reference_sources rs on rs.id = q.reference_id
where public.is_admin_for_org(a.organization_id, e.branch_id);

create or replace function public.refresh_team_report(p_cycle_id uuid, p_branch_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_required integer;
  v_submitted integer;
  v_completion numeric;
  v_average numeric;
  v_status text;
  v_team_status text;
  v_report_id uuid;
begin
  select organization_id into v_org from public.evaluation_cycles where id = p_cycle_id;

  select count(*) into v_required
  from public.evaluations
  where cycle_id = p_cycle_id
    and branch_id = p_branch_id;

  select count(*), avg(score_percentage) into v_submitted, v_average
  from public.evaluations
  where cycle_id = p_cycle_id
    and branch_id = p_branch_id
    and status = 'submitted';

  v_completion := case when v_required = 0 then 0 else (v_submitted::numeric / v_required::numeric) * 100 end;
  v_status := case when v_required > 0 and v_submitted = v_required then 'final' else 'incomplete' end;
  v_team_status := case
    when v_average >= 85 then 'قوي'
    when v_average >= 70 then 'جيد'
    when v_average >= 55 then 'بحاجة تحسين'
    when v_average is null then null
    else 'عالي الخطورة'
  end;

  select id into v_report_id
  from public.team_reports
  where cycle_id = p_cycle_id
    and branch_id = p_branch_id
  limit 1;

  if v_report_id is null then
    insert into public.team_reports (
      organization_id,
      cycle_id,
      branch_id,
      status,
      completion_percentage,
      submitted_count,
      required_count,
      overall_score,
      team_status,
      finalized_at
    ) values (
      v_org,
      p_cycle_id,
      p_branch_id,
      v_status,
      v_completion,
      v_submitted,
      v_required,
      v_average,
      v_team_status,
      case when v_status = 'final' then now() else null end
    );
  else
    update public.team_reports
      set status = v_status,
          completion_percentage = v_completion,
          submitted_count = v_submitted,
          required_count = v_required,
          overall_score = v_average,
          team_status = v_team_status,
          finalized_at = case when v_status = 'final' then coalesce(finalized_at, now()) else null end
    where id = v_report_id;
  end if;
end;
$$;

create or replace function public.submit_employee_evaluation(p_evaluation_id uuid, p_answers jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_evaluation public.evaluations%rowtype;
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

  if v_evaluation.status = 'submitted' then
    raise exception 'Evaluation already submitted.';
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
        risk_level = case
          when v_percentage >= 85 then 'قوي'
          when v_percentage >= 70 then 'جيد'
          when v_percentage >= 55 then 'بحاجة تحسين'
          else 'عالي الخطورة'
        end,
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

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.branches enable row level security;
alter table public.positions enable row level security;
alter table public.employees enable row level security;
alter table public.reference_sources enable row level security;
alter table public.evaluation_categories enable row level security;
alter table public.answer_scales enable row level security;
alter table public.questions enable row level security;
alter table public.evaluation_cycles enable row level security;
alter table public.evaluations enable row level security;
alter table public.evaluation_answers enable row level security;
alter table public.team_reports enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

create policy organizations_admin_read on public.organizations
for select using (public.is_platform_owner() or id = public.current_organization_id());

create policy profiles_self_or_admin_read on public.profiles
for select using (
  id = auth.uid()
  or public.is_platform_owner()
  or public.is_admin_for_org(organization_id)
);

create policy profiles_self_update on public.profiles
for update using (id = auth.uid()) with check (id = auth.uid());

create policy branches_admin_read on public.branches
for select using (public.is_admin_for_org(organization_id, id));

create policy positions_admin_read on public.positions
for select using (public.is_admin_for_org(organization_id));

create policy employees_self_or_admin_read on public.employees
for select using (
  profile_id = auth.uid()
  or public.is_admin_for_org(organization_id, branch_id)
);

create policy admin_manage_employees on public.employees
for all using (public.is_admin_for_org(organization_id, branch_id))
with check (public.is_admin_for_org(organization_id, branch_id));

create policy admin_manage_references on public.reference_sources
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

create policy admin_manage_categories on public.evaluation_categories
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

create policy admin_read_scales on public.answer_scales
for select using (public.is_admin_for_org(organization_id));

create policy admin_manage_questions on public.questions
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

create policy admin_manage_cycles on public.evaluation_cycles
for all using (public.is_admin_for_org(organization_id, branch_id))
with check (public.is_admin_for_org(organization_id, branch_id));

create policy admin_read_evaluations on public.evaluations
for select using (public.is_admin_for_org(organization_id, branch_id));

create policy admin_update_evaluations on public.evaluations
for update using (public.is_admin_for_org(organization_id, branch_id))
with check (public.is_admin_for_org(organization_id, branch_id));

create policy admin_read_answers on public.evaluation_answers
for select using (
  exists (
    select 1 from public.evaluations e
    where e.id = evaluation_id
      and public.is_admin_for_org(e.organization_id, e.branch_id)
  )
);

create policy admin_read_team_reports on public.team_reports
for select using (public.is_admin_for_org(organization_id, branch_id));

create policy admin_insert_audit_logs on public.audit_logs
for insert with check (
  actor_profile_id = auth.uid()
  and (organization_id is null or public.is_admin_for_org(organization_id))
);

create policy admin_read_audit_logs on public.audit_logs
for select using (public.is_admin_for_org(organization_id));

create policy notifications_own_read on public.notifications
for select using (profile_id = auth.uid());

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on public.organizations, public.profiles, public.branches, public.positions,
  public.employees, public.reference_sources, public.evaluation_categories,
  public.answer_scales, public.questions, public.evaluation_cycles,
  public.evaluations, public.evaluation_answers, public.team_reports,
  public.audit_logs, public.notifications to authenticated;

grant insert, update, delete on public.branches, public.positions, public.employees,
  public.reference_sources, public.evaluation_categories, public.answer_scales,
  public.questions, public.evaluation_cycles, public.evaluations,
  public.team_reports, public.notifications to authenticated;

grant insert on public.audit_logs to authenticated;

grant select on public.employee_evaluation_assignments_safe,
  public.employee_questions_safe,
  public.questions_admin_view,
  public.admin_evaluation_results,
  public.admin_evaluation_answers to authenticated;

grant execute on function public.submit_employee_evaluation(uuid, jsonb) to authenticated;
grant execute on function public.current_profile_role() to authenticated;
grant execute on function public.current_organization_id() to authenticated;
grant execute on function public.is_platform_owner() to authenticated;
grant execute on function public.is_admin_for_org(uuid, uuid) to authenticated;
