create extension if not exists pgcrypto;

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'evaluation_assignments'
      and c.relkind = 'v'
  ) then
    execute 'drop view public.evaluation_assignments cascade';
  end if;

  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'evaluation_responses'
      and c.relkind = 'v'
  ) then
    execute 'drop view public.evaluation_responses cascade';
  end if;

  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'evaluation_scores'
      and c.relkind = 'v'
  ) then
    execute 'drop view public.evaluation_scores cascade';
  end if;
end $$;

drop view if exists public.employee_questions_safe;
drop view if exists public.employee_evaluation_assignments_safe;
drop view if exists public.admin_evaluation_answers;
drop view if exists public.admin_evaluation_results;

do $$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'evaluations'
      and c.contype = 'u'
      and pg_get_constraintdef(c.oid) ilike '%employee_id%'
  loop
    execute format('alter table public.evaluations drop constraint if exists %I', r.conname);
  end loop;
end $$;

create table if not exists public.evaluation_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  org_id uuid generated always as (organization_id) stored,
  name text not null,
  position_id uuid references public.positions(id) on delete set null,
  description text,
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.evaluation_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  org_id uuid generated always as (organization_id) stored,
  employee_id uuid not null references public.employees(id) on delete cascade,
  cycle_id uuid references public.evaluation_cycles(id) on delete set null,
  template_id uuid references public.evaluation_templates(id) on delete set null,
  branch_id uuid not null references public.branches(id) on delete restrict,
  position_id uuid not null references public.positions(id) on delete restrict,
  assigned_by uuid references public.profiles(id) on delete set null,
  evaluator_id uuid references public.profiles(id) on delete set null,
  evaluator_type text not null default 'self'
    check (evaluator_type in ('self', 'manager', 'admin')),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'submitted', 'reviewed', 'closed', 'cancelled')),
  assigned_at timestamptz not null default now(),
  due_at timestamptz,
  started_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  notes text,
  attempt_number integer not null default 1 check (attempt_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.evaluation_responses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  org_id uuid generated always as (organization_id) stored,
  assignment_id uuid not null references public.evaluation_assignments(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  answer_value numeric not null,
  answer_text text,
  respondent_type text not null default 'self'
    check (respondent_type in ('self', 'manager', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, question_id, respondent_type)
);

create table if not exists public.evaluation_scores (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  org_id uuid generated always as (organization_id) stored,
  assignment_id uuid not null references public.evaluation_assignments(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  total_score numeric not null,
  category_scores jsonb not null default '{}'::jsonb,
  result_label text,
  recommendation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id)
);

create index if not exists evaluation_templates_org_position_idx
  on public.evaluation_templates (organization_id, position_id)
  where active = true;

create index if not exists evaluation_assignments_org_employee_idx
  on public.evaluation_assignments (organization_id, employee_id, assigned_at desc);

create index if not exists evaluation_assignments_org_status_idx
  on public.evaluation_assignments (organization_id, status, assigned_at desc);

create index if not exists evaluation_assignments_org_cycle_idx
  on public.evaluation_assignments (organization_id, cycle_id, branch_id);

create index if not exists evaluation_assignments_org_position_idx
  on public.evaluation_assignments (organization_id, position_id, branch_id);

create index if not exists evaluation_responses_assignment_idx
  on public.evaluation_responses (assignment_id);

create index if not exists evaluation_responses_question_idx
  on public.evaluation_responses (organization_id, question_id);

create index if not exists evaluation_scores_employee_idx
  on public.evaluation_scores (organization_id, employee_id, created_at desc);

drop trigger if exists evaluation_templates_updated_at on public.evaluation_templates;
create trigger evaluation_templates_updated_at
before update on public.evaluation_templates
for each row execute function public.set_updated_at();

drop trigger if exists evaluation_assignments_updated_at on public.evaluation_assignments;
create trigger evaluation_assignments_updated_at
before update on public.evaluation_assignments
for each row execute function public.set_updated_at();

drop trigger if exists evaluation_responses_updated_at on public.evaluation_responses;
create trigger evaluation_responses_updated_at
before update on public.evaluation_responses
for each row execute function public.set_updated_at();

drop trigger if exists evaluation_scores_updated_at on public.evaluation_scores;
create trigger evaluation_scores_updated_at
before update on public.evaluation_scores
for each row execute function public.set_updated_at();

insert into public.evaluation_assignments (
  id,
  organization_id,
  employee_id,
  cycle_id,
  branch_id,
  position_id,
  status,
  assigned_at,
  started_at,
  submitted_at,
  reviewed_at,
  attempt_number,
  created_at,
  updated_at
)
select
  e.id,
  e.organization_id,
  e.employee_id,
  e.cycle_id,
  e.branch_id,
  e.position_id,
  case
    when e.review_status = 'approved' then 'reviewed'
    when e.status = 'assigned' then 'pending'
    when e.status = 'reopened' then 'in_progress'
    when e.status in ('in_progress', 'submitted') then e.status
    else 'pending'
  end,
  e.created_at,
  e.started_at,
  e.submitted_at,
  e.reviewed_at,
  row_number() over (
    partition by e.organization_id, e.employee_id
    order by e.created_at, e.id
  ),
  e.created_at,
  e.updated_at
from public.evaluations e
on conflict (id) do nothing;

insert into public.evaluation_responses (
  id,
  organization_id,
  assignment_id,
  employee_id,
  question_id,
  answer_value,
  answer_text,
  respondent_type,
  created_at,
  updated_at
)
select
  a.id,
  a.organization_id,
  a.evaluation_id,
  e.employee_id,
  a.question_id,
  a.score,
  nullif(concat_ws(E'\n', nullif(a.note, ''), nullif(a.example_text, '')), ''),
  'self',
  a.created_at,
  a.updated_at
from public.evaluation_answers a
join public.evaluations e on e.id = a.evaluation_id
where exists (
  select 1
  from public.evaluation_assignments ea
  where ea.id = a.evaluation_id
)
on conflict (id) do nothing;

insert into public.evaluation_scores (
  organization_id,
  assignment_id,
  employee_id,
  total_score,
  category_scores,
  result_label,
  recommendation,
  created_at,
  updated_at
)
select
  e.organization_id,
  e.id,
  e.employee_id,
  coalesce(e.score_percentage, e.total_score, 0),
  '{}'::jsonb,
  e.risk_level,
  e.admin_notes,
  coalesce(e.submitted_at, e.updated_at, e.created_at),
  e.updated_at
from public.evaluations e
where e.score_percentage is not null
   or e.total_score is not null
on conflict (assignment_id) do update
  set total_score = excluded.total_score,
      result_label = excluded.result_label,
      recommendation = excluded.recommendation,
      updated_at = now();

alter table public.manager_reviews add column if not exists assignment_id uuid;

do $$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'manager_reviews'
      and c.contype = 'f'
      and pg_get_constraintdef(c.oid) ilike '%evaluation_id%'
  loop
    execute format('alter table public.manager_reviews drop constraint if exists %I', r.conname);
  end loop;
end $$;

alter table public.manager_reviews
  alter column evaluation_id drop not null;

update public.manager_reviews
set assignment_id = evaluation_id
where assignment_id is null
  and evaluation_id is not null
  and exists (
    select 1
    from public.evaluation_assignments ea
    where ea.id = manager_reviews.evaluation_id
  );

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'manager_reviews_assignment_id_key'
      and conrelid = 'public.manager_reviews'::regclass
  ) then
    alter table public.manager_reviews
      add constraint manager_reviews_assignment_id_key unique (assignment_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'manager_reviews_assignment_id_fkey'
      and conrelid = 'public.manager_reviews'::regclass
  ) then
    alter table public.manager_reviews
      add constraint manager_reviews_assignment_id_fkey
      foreign key (assignment_id)
      references public.evaluation_assignments(id)
      on delete cascade;
  end if;
end $$;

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
  select organization_id into v_org
  from public.evaluation_cycles
  where id = p_cycle_id;

  if v_org is null then
    return;
  end if;

  select count(*) into v_required
  from public.evaluation_assignments
  where cycle_id = p_cycle_id
    and branch_id = p_branch_id
    and status <> 'cancelled';

  select count(*), avg(s.total_score) into v_submitted, v_average
  from public.evaluation_assignments a
  join public.evaluation_scores s on s.assignment_id = a.id
  where a.cycle_id = p_cycle_id
    and a.branch_id = p_branch_id
    and a.status in ('submitted', 'reviewed', 'closed');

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

create or replace function public.start_employee_evaluation(p_assignment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.evaluation_assignments a
  set status = 'in_progress',
      started_at = coalesce(a.started_at, now())
  from public.employees emp
  where a.id = p_assignment_id
    and emp.id = a.employee_id
    and emp.profile_id = auth.uid()
    and emp.active = true
    and coalesce(emp.status, emp.employment_status, 'active') = 'active'
    and a.status = 'pending';
end;
$$;

create or replace function public.submit_employee_evaluation(p_evaluation_id uuid, p_answers jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignment public.evaluation_assignments%rowtype;
  v_expected_count integer;
  v_submitted_count integer;
  v_require_all boolean;
  v_percentage numeric;
  v_overconfidence boolean;
  v_category_scores jsonb;
  v_result_label text;
begin
  select a.* into v_assignment
  from public.evaluation_assignments a
  join public.employees emp on emp.id = a.employee_id
  where a.id = p_evaluation_id
    and emp.profile_id = auth.uid()
    and emp.active = true
    and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  for update;

  if v_assignment.id is null then
    raise exception 'Evaluation assignment not found for current employee.';
  end if;

  if v_assignment.status in ('submitted', 'reviewed', 'closed') then
    raise exception 'Evaluation already submitted.';
  end if;

  if v_assignment.status = 'cancelled' then
    raise exception 'Evaluation assignment is cancelled.';
  end if;

  select coalesce(os.require_all_questions, true)
    into v_require_all
  from public.organization_settings os
  where os.organization_id = v_assignment.organization_id;

  v_require_all := coalesce(v_require_all, true);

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
  where q.organization_id = v_assignment.organization_id
    and q.position_id = v_assignment.position_id
    and q.active = true
    and q.approval_status = 'approved';

  select count(*) into v_submitted_count from tmp_answers;

  if v_expected_count = 0 then
    raise exception 'No active approved questions exist for this assignment.';
  end if;

  if v_require_all and v_expected_count <> v_submitted_count then
    raise exception 'All approved questions must be answered.';
  end if;

  if not v_require_all and v_submitted_count = 0 then
    raise exception 'At least one question must be answered.';
  end if;

  if exists (
    select 1
    from tmp_answers ta
    left join public.questions q
      on q.id = ta.question_id
      and q.organization_id = v_assignment.organization_id
      and q.position_id = v_assignment.position_id
      and q.active = true
      and q.approval_status = 'approved'
    left join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
    where q.id is null or rs.id is null
  ) then
    raise exception 'Submitted answers include an inactive or unapproved question.';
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

  delete from public.evaluation_responses
  where assignment_id = p_evaluation_id
    and respondent_type = 'self';

  insert into public.evaluation_responses (
    organization_id,
    assignment_id,
    employee_id,
    question_id,
    answer_value,
    answer_text,
    respondent_type
  )
  select
    v_assignment.organization_id,
    p_evaluation_id,
    v_assignment.employee_id,
    ta.question_id,
    ta.score,
    nullif(concat_ws(E'\n', ta.note, ta.example_text), ''),
    'self'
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

  select coalesce(jsonb_object_agg(category_name, rounded_score), '{}'::jsonb)
    into v_category_scores
  from (
    select
      c.name_ar as category_name,
      round(avg(
        (
          case
            when q.is_reverse_question then (s.max_value + s.min_value - ta.score)
            else ta.score
          end
        )::numeric / s.max_value::numeric * 100
      ), 2) as rounded_score
    from tmp_answers ta
    join public.questions q on q.id = ta.question_id
    join public.answer_scales s on s.id = q.answer_scale_id
    join public.evaluation_categories c on c.id = q.category_id
    group by c.name_ar
  ) category_rows;

  select
    count(*) filter (where ta.score = s.max_value)::numeric / nullif(count(*), 0) > 0.85
    and count(*) filter (where ta.score = s.max_value and ta.example_text is null) > 0
    into v_overconfidence
  from tmp_answers ta
  join public.questions q on q.id = ta.question_id
  join public.answer_scales s on s.id = q.answer_scale_id;

  v_result_label := case
    when v_percentage >= 85 then 'قوي'
    when v_percentage >= 70 then 'جيد'
    when v_percentage >= 55 then 'بحاجة تحسين'
    else 'عالي الخطورة'
  end;

  insert into public.evaluation_scores (
    organization_id,
    assignment_id,
    employee_id,
    total_score,
    category_scores,
    result_label,
    recommendation
  ) values (
    v_assignment.organization_id,
    p_evaluation_id,
    v_assignment.employee_id,
    round(v_percentage, 2),
    coalesce(v_category_scores, '{}'::jsonb),
    v_result_label,
    case
      when v_percentage >= 85 then 'استمرار ومشاركة أفضل الممارسات.'
      when v_percentage >= 70 then 'متابعة خفيفة للحفاظ على المستوى.'
      when v_percentage >= 55 then 'خطة تدريب قصيرة ومتابعة.'
      else 'مراجعة إدارية عاجلة وخطة تحسين واضحة.'
    end
  )
  on conflict (assignment_id) do update
    set total_score = excluded.total_score,
        category_scores = excluded.category_scores,
        result_label = excluded.result_label,
        recommendation = excluded.recommendation,
        updated_at = now();

  update public.evaluation_assignments
    set status = 'submitted',
        started_at = coalesce(started_at, now()),
        submitted_at = now()
  where id = p_evaluation_id;

  update public.evaluations
    set status = 'submitted',
        submitted_at = now(),
        total_score = round(v_percentage, 2),
        score_percentage = round(v_percentage, 2),
        risk_level = v_result_label,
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
    v_assignment.organization_id,
    auth.uid(),
    'submit_evaluation_assignment',
    'evaluation_assignment',
    p_evaluation_id,
    jsonb_build_object('client_result_payload', false)
  );

  if v_assignment.cycle_id is not null then
    perform public.refresh_team_report(v_assignment.cycle_id, v_assignment.branch_id);
  end if;
end;
$$;

create or replace view public.employee_evaluation_assignments_safe as
select
  a.id,
  a.organization_id,
  a.employee_id,
  a.cycle_id,
  a.template_id,
  a.position_id,
  coalesce(t.name, ec.title, ec.name, 'تقييم') as title,
  a.evaluator_type,
  a.status,
  b.name_ar as branch_name,
  p.name_ar as position_name,
  ec.starts_at,
  ec.ends_at,
  a.assigned_at,
  a.due_at,
  a.started_at,
  a.submitted_at,
  a.reviewed_at,
  a.notes,
  a.attempt_number,
  case when coalesce(os.show_score_to_employee, false) then s.total_score else null end as score_percentage,
  case when coalesce(os.show_score_to_employee, false) then s.result_label else null end as risk_level,
  coalesce(os.show_score_to_employee, false) as can_view_score
from public.evaluation_assignments a
join public.employees emp on emp.id = a.employee_id
left join public.evaluation_cycles ec on ec.id = a.cycle_id
left join public.evaluation_templates t on t.id = a.template_id
join public.branches b on b.id = a.branch_id
join public.positions p on p.id = a.position_id
left join public.organization_settings os on os.organization_id = a.organization_id
left join public.evaluation_scores s on s.assignment_id = a.id
where emp.profile_id = auth.uid()
  and emp.active = true
  and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  and a.status <> 'cancelled';

create or replace view public.employee_questions_safe as
select
  a.id as assignment_id,
  q.id,
  q.organization_id,
  q.position_id,
  q.category_id,
  c.name_ar as category_name,
  q.question_text_ar,
  coalesce(q.answer_type, 'rating_1_5') as answer_type,
  coalesce(q.required, true) as required,
  coalesce(q.sort_order, 100) as sort_order,
  s.labels
from public.evaluation_assignments a
join public.employees emp on emp.id = a.employee_id
join public.questions q on q.position_id = a.position_id
join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
join public.evaluation_categories c on c.id = q.category_id and c.active = true
join public.answer_scales s on s.id = q.answer_scale_id
where emp.profile_id = auth.uid()
  and emp.active = true
  and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  and a.status in ('pending', 'in_progress')
  and q.organization_id = a.organization_id
  and q.active = true
  and q.approval_status = 'approved';

create or replace view public.admin_evaluation_results as
select
  a.id,
  a.organization_id,
  a.employee_id,
  emp.full_name as employee_name,
  b.name_ar as branch_name,
  p.name_ar as position_name,
  coalesce(t.name, ec.title, ec.name, 'تقييم') as evaluation_name,
  a.evaluator_type,
  a.assigned_at,
  a.due_at,
  a.submitted_at,
  a.reviewed_at,
  s.total_score,
  s.total_score as score_percentage,
  s.result_label as risk_level,
  100::numeric as consistency_score,
  false as overconfidence_flag,
  case
    when a.status = 'reviewed' then 'approved'
    else a.status
  end as review_status,
  s.recommendation as admin_notes
from public.evaluation_assignments a
join public.employees emp on emp.id = a.employee_id
left join public.evaluation_cycles ec on ec.id = a.cycle_id
left join public.evaluation_templates t on t.id = a.template_id
join public.branches b on b.id = a.branch_id
join public.positions p on p.id = a.position_id
left join public.evaluation_scores s on s.assignment_id = a.id
where a.status in ('submitted', 'reviewed', 'closed')
  and public.is_admin_for_org(a.organization_id, a.branch_id);

create or replace view public.admin_evaluation_answers as
select
  r.id,
  r.organization_id,
  r.assignment_id as evaluation_id,
  r.assignment_id,
  r.answer_value as score,
  r.answer_text as note,
  null::text as example_text,
  q.question_text_ar,
  c.name_ar as category_name,
  rs.title as reference_title,
  rs.type as reference_type,
  q.risk_signal_low,
  q.admin_recommendation_logic
from public.evaluation_responses r
join public.evaluation_assignments a on a.id = r.assignment_id
join public.questions q on q.id = r.question_id
join public.evaluation_categories c on c.id = q.category_id
join public.reference_sources rs on rs.id = q.reference_id
where public.is_admin_for_org(r.organization_id, a.branch_id);

alter table public.evaluation_templates enable row level security;
alter table public.evaluation_assignments enable row level security;
alter table public.evaluation_responses enable row level security;
alter table public.evaluation_scores enable row level security;

drop policy if exists admin_manage_evaluation_templates on public.evaluation_templates;
create policy admin_manage_evaluation_templates on public.evaluation_templates
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

drop policy if exists admin_manage_evaluation_assignments on public.evaluation_assignments;
create policy admin_manage_evaluation_assignments on public.evaluation_assignments
for all using (public.is_admin_for_org(organization_id, branch_id))
with check (public.is_admin_for_org(organization_id, branch_id));

drop policy if exists employee_read_own_evaluation_assignments on public.evaluation_assignments;
create policy employee_read_own_evaluation_assignments on public.evaluation_assignments
for select using (
  exists (
    select 1
    from public.employees emp
    where emp.id = employee_id
      and emp.profile_id = auth.uid()
      and emp.active = true
      and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  )
);

drop policy if exists admin_read_evaluation_responses on public.evaluation_responses;
create policy admin_read_evaluation_responses on public.evaluation_responses
for select using (
  exists (
    select 1
    from public.evaluation_assignments a
    where a.id = assignment_id
      and public.is_admin_for_org(a.organization_id, a.branch_id)
  )
);

drop policy if exists employee_read_own_evaluation_responses on public.evaluation_responses;
create policy employee_read_own_evaluation_responses on public.evaluation_responses
for select using (
  exists (
    select 1
    from public.evaluation_assignments a
    join public.employees emp on emp.id = a.employee_id
    where a.id = assignment_id
      and emp.profile_id = auth.uid()
      and emp.active = true
      and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  )
);

drop policy if exists admin_read_evaluation_scores on public.evaluation_scores;
create policy admin_read_evaluation_scores on public.evaluation_scores
for select using (
  exists (
    select 1
    from public.evaluation_assignments a
    where a.id = assignment_id
      and public.is_admin_for_org(a.organization_id, a.branch_id)
  )
);

drop policy if exists employee_read_allowed_evaluation_scores on public.evaluation_scores;
create policy employee_read_allowed_evaluation_scores on public.evaluation_scores
for select using (
  exists (
    select 1
    from public.evaluation_assignments a
    join public.employees emp on emp.id = a.employee_id
    join public.organization_settings os on os.organization_id = a.organization_id
    where a.id = assignment_id
      and emp.profile_id = auth.uid()
      and emp.active = true
      and coalesce(emp.status, emp.employment_status, 'active') = 'active'
      and os.show_score_to_employee = true
  )
);

drop policy if exists manager_reviews_admin_read on public.manager_reviews;
create policy manager_reviews_admin_read on public.manager_reviews
for select using (
  exists (
    select 1
    from public.evaluation_assignments a
    where a.id = manager_reviews.assignment_id
      and public.is_admin_for_org(a.organization_id, a.branch_id)
  )
);

drop policy if exists manager_reviews_admin_write on public.manager_reviews;
create policy manager_reviews_admin_write on public.manager_reviews
for all using (
  exists (
    select 1
    from public.evaluation_assignments a
    where a.id = manager_reviews.assignment_id
      and public.is_admin_for_org(a.organization_id, a.branch_id)
  )
)
with check (
  exists (
    select 1
    from public.evaluation_assignments a
    where a.id = manager_reviews.assignment_id
      and a.organization_id = manager_reviews.organization_id
      and public.is_admin_for_org(a.organization_id, a.branch_id)
  )
);

grant select, insert, update, delete on public.evaluation_templates,
  public.evaluation_assignments to authenticated;

grant select on public.evaluation_responses, public.evaluation_scores to authenticated;

grant select on public.employee_evaluation_assignments_safe,
  public.employee_questions_safe,
  public.admin_evaluation_results,
  public.admin_evaluation_answers to authenticated;

grant all privileges on public.evaluation_templates,
  public.evaluation_assignments,
  public.evaluation_responses,
  public.evaluation_scores to service_role;

grant select on public.employee_evaluation_assignments_safe,
  public.employee_questions_safe,
  public.admin_evaluation_results,
  public.admin_evaluation_answers to service_role;

grant execute on function public.start_employee_evaluation(uuid) to authenticated;
grant execute on function public.submit_employee_evaluation(uuid, jsonb) to authenticated;
grant execute on function public.refresh_team_report(uuid, uuid) to authenticated;

grant execute on function public.start_employee_evaluation(uuid) to service_role;
grant execute on function public.submit_employee_evaluation(uuid, jsonb) to service_role;
grant execute on function public.refresh_team_report(uuid, uuid) to service_role;
