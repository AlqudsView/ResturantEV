-- Production source-of-truth hardening.
-- Run after 004_sellable_product_upgrade.sql.

alter table public.organization_settings
  add column if not exists evaluation_scale_labels jsonb not null default
    '[{"value":1,"label":"Poor"},{"value":2,"label":"Needs improvement"},{"value":3,"label":"Acceptable"},{"value":4,"label":"Good"},{"value":5,"label":"Excellent"}]'::jsonb;

insert into public.organization_settings (
  organization_id,
  organization_name,
  logo_url,
  default_language,
  timezone,
  brand_color
)
select
  o.id,
  o.name,
  o.logo_url,
  coalesce(o.language, 'ar'),
  coalesce(o.timezone, 'Asia/Amman'),
  coalesce(o.primary_color, '#546a36')
from public.organizations o
on conflict (organization_id) do nothing;

update public.organization_settings s
set
  organization_name = coalesce(nullif(s.organization_name, ''), o.name),
  logo_url = coalesce(s.logo_url, o.logo_url),
  default_language = coalesce(nullif(s.default_language, ''), o.language, 'ar'),
  timezone = coalesce(nullif(s.timezone, ''), o.timezone, 'Asia/Amman'),
  brand_color = coalesce(nullif(s.brand_color, ''), o.primary_color, '#546a36')
from public.organizations o
where o.id = s.organization_id;

create or replace function public.sync_organization_from_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.organizations
  set
    name = new.organization_name,
    logo_url = new.logo_url,
    language = new.default_language,
    timezone = new.timezone,
    primary_color = new.brand_color
  where id = new.organization_id;

  return new;
end;
$$;

drop trigger if exists organization_settings_sync_organization on public.organization_settings;
create trigger organization_settings_sync_organization
after insert or update of organization_name, logo_url, default_language, timezone, brand_color
on public.organization_settings
for each row execute function public.sync_organization_from_settings();

update public.branches
set
  status = case when active then 'active' else 'inactive' end
where status is distinct from case when active then 'active' else 'inactive' end;

update public.positions
set
  status = case when active then 'active' else 'inactive' end
where status is distinct from case when active then 'active' else 'inactive' end;

update public.reference_sources
set
  status = case when active then 'active' else 'inactive' end
where status is distinct from case when active then 'active' else 'inactive' end;

update public.questions
set
  status = case when active then 'active' else 'inactive' end
where status is distinct from case when active then 'active' else 'inactive' end;

update public.employees
set
  status = case when active then 'active' else 'inactive' end,
  employment_status = case when active then 'active' else 'inactive' end
where status is distinct from case when active then 'active' else 'inactive' end
   or employment_status is distinct from case when active then 'active' else 'inactive' end;

create or replace function public.sync_status_active()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.status is null then
      new.status := case when coalesce(new.active, true) then 'active' else 'inactive' end;
    end if;
    new.active := new.status = 'active';
    return new;
  end if;

  if new.status is distinct from old.status then
    new.active := new.status = 'active';
  elsif new.active is distinct from old.active then
    new.status := case when new.active then 'active' else 'inactive' end;
  end if;

  return new;
end;
$$;

drop trigger if exists branches_sync_status_active on public.branches;
create trigger branches_sync_status_active
before insert or update of status, active on public.branches
for each row execute function public.sync_status_active();

drop trigger if exists positions_sync_status_active on public.positions;
create trigger positions_sync_status_active
before insert or update of status, active on public.positions
for each row execute function public.sync_status_active();

drop trigger if exists reference_sources_sync_status_active on public.reference_sources;
create trigger reference_sources_sync_status_active
before insert or update of status, active on public.reference_sources
for each row execute function public.sync_status_active();

drop trigger if exists questions_sync_status_active on public.questions;
create trigger questions_sync_status_active
before insert or update of status, active on public.questions
for each row execute function public.sync_status_active();

drop trigger if exists employees_sync_status_active on public.employees;
create trigger employees_sync_status_active
before insert or update of status, active on public.employees
for each row execute function public.sync_status_active();

create index if not exists branches_org_status_idx
  on public.branches (organization_id, status);
create index if not exists positions_org_status_idx
  on public.positions (organization_id, status);
create index if not exists employees_org_status_idx
  on public.employees (organization_id, status, branch_id, position_id);
create index if not exists reference_sources_org_status_idx
  on public.reference_sources (organization_id, status);
create index if not exists questions_org_status_position_idx
  on public.questions (organization_id, status, position_id, sort_order);
create index if not exists organization_settings_org_idx
  on public.organization_settings (organization_id);

alter table public.organization_settings enable row level security;
alter table public.manager_reviews enable row level security;

drop policy if exists organization_settings_member_read on public.organization_settings;
create policy organization_settings_member_read on public.organization_settings
for select using (
  public.is_platform_owner()
  or organization_id = public.current_organization_id()
);

drop policy if exists organization_settings_admin_write on public.organization_settings;
create policy organization_settings_admin_write on public.organization_settings
for all using (
  public.is_platform_owner()
  or (
    public.current_profile_role() in ('org_owner', 'admin')
    and organization_id = public.current_organization_id()
  )
)
with check (
  public.is_platform_owner()
  or (
    public.current_profile_role() in ('org_owner', 'admin')
    and organization_id = public.current_organization_id()
  )
);

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
for update using (
  public.is_platform_owner()
  or (
    public.current_profile_role() in ('org_owner', 'admin')
    and organization_id = public.current_organization_id()
  )
)
with check (
  public.is_platform_owner()
  or (
    public.current_profile_role() in ('org_owner', 'admin')
    and organization_id = public.current_organization_id()
  )
);

drop policy if exists positions_org_member_read on public.positions;
create policy positions_org_member_read on public.positions
for select using (
  public.is_platform_owner()
  or organization_id = public.current_organization_id()
);

drop policy if exists branches_org_member_read on public.branches;
create policy branches_org_member_read on public.branches
for select using (
  public.is_platform_owner()
  or organization_id = public.current_organization_id()
);

drop policy if exists answer_scales_org_member_read on public.answer_scales;
create policy answer_scales_org_member_read on public.answer_scales
for select using (
  public.is_platform_owner()
  or organization_id = public.current_organization_id()
);

drop policy if exists manager_reviews_admin_read on public.manager_reviews;
create policy manager_reviews_admin_read on public.manager_reviews
for select using (
  exists (
    select 1
    from public.evaluations e
    where e.id = manager_reviews.evaluation_id
      and public.is_admin_for_org(e.organization_id, e.branch_id)
  )
);

drop policy if exists manager_reviews_admin_write on public.manager_reviews;
create policy manager_reviews_admin_write on public.manager_reviews
for all using (
  exists (
    select 1
    from public.evaluations e
    where e.id = manager_reviews.evaluation_id
      and public.is_admin_for_org(e.organization_id, e.branch_id)
  )
)
with check (
  exists (
    select 1
    from public.evaluations e
    where e.id = manager_reviews.evaluation_id
      and e.organization_id = manager_reviews.organization_id
      and public.is_admin_for_org(e.organization_id, e.branch_id)
  )
);

drop view if exists public.employee_questions_safe;
drop view if exists public.employee_evaluation_assignments_safe;

create or replace view public.employee_evaluation_assignments_safe
with (security_invoker = false)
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
  e.score_percentage,
  e.risk_level,
  e.review_status,
  (
    e.status = 'submitted'
    and coalesce(os.show_score_to_employee, false) is true
    and (
      coalesce(os.report_visibility, 'admin_only') <> 'employee_after_review'
      or e.review_status = 'approved'
    )
  ) as can_view_score,
  e.created_at
from public.evaluations e
join public.employees emp on emp.id = e.employee_id
join public.evaluation_cycles ec on ec.id = e.cycle_id
join public.branches b on b.id = e.branch_id
join public.positions p on p.id = e.position_id
left join public.organization_settings os on os.organization_id = e.organization_id
where emp.profile_id = auth.uid()
  and emp.active = true
  and emp.status = 'active'
  and ec.status = 'active'
  and e.status in ('assigned', 'in_progress', 'submitted', 'reopened');

create or replace view public.employee_questions_safe
with (security_invoker = false)
as
select
  q.id,
  q.organization_id,
  q.position_id,
  q.category_id,
  c.name_ar as category_name,
  q.question_text_ar,
  q.answer_type,
  q.required,
  q.sort_order,
  coalesce(os.evaluation_scale_labels, s.labels) as labels
from public.questions q
join public.reference_sources rs
  on rs.id = q.reference_id
  and rs.active = true
  and rs.status = 'active'
join public.evaluation_categories c
  on c.id = q.category_id
  and c.active = true
join public.answer_scales s on s.id = q.answer_scale_id
left join public.organization_settings os on os.organization_id = q.organization_id
where q.active = true
  and q.status = 'active'
  and q.approval_status = 'approved'
  and q.reference_id is not null
  and exists (
    select 1
    from public.evaluations e
    join public.employees emp on emp.id = e.employee_id
    join public.evaluation_cycles ec on ec.id = e.cycle_id
    where emp.profile_id = auth.uid()
      and emp.active = true
      and emp.status = 'active'
      and e.position_id = q.position_id
      and e.organization_id = q.organization_id
      and e.status in ('assigned', 'in_progress', 'reopened')
      and ec.status = 'active'
  );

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
  v_required_count integer;
  v_required_submitted_count integer;
  v_submitted_count integer;
  v_percentage numeric;
  v_overconfidence boolean;
  v_require_all_questions boolean := true;
  v_allow_employee_comments boolean := true;
begin
  select e.* into v_evaluation
  from public.evaluations e
  join public.employees emp on emp.id = e.employee_id
  where e.id = p_evaluation_id
    and emp.profile_id = auth.uid()
    and emp.active = true
    and emp.status = 'active'
  for update;

  if v_evaluation.id is null then
    raise exception 'Evaluation not found or not assigned to current employee.';
  end if;

  select
    coalesce(os.require_all_questions, true),
    coalesce(os.allow_employee_comments, true)
    into v_require_all_questions, v_allow_employee_comments
  from public.organization_settings os
  where os.organization_id = v_evaluation.organization_id;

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
  select
    question_id,
    score,
    case when v_allow_employee_comments then nullif(trim(note), '') else null end,
    case when v_allow_employee_comments then nullif(trim(example_text), '') else null end
  from jsonb_to_recordset(p_answers) as x(
    question_id uuid,
    score integer,
    note text,
    example_text text
  );

  select count(*) into v_expected_count
  from public.questions q
  join public.reference_sources rs
    on rs.id = q.reference_id
    and rs.active = true
    and rs.status = 'active'
  where q.organization_id = v_evaluation.organization_id
    and q.position_id = v_evaluation.position_id
    and q.active = true
    and q.status = 'active'
    and q.approval_status = 'approved';

  select count(*) into v_required_count
  from public.questions q
  join public.reference_sources rs
    on rs.id = q.reference_id
    and rs.active = true
    and rs.status = 'active'
  where q.organization_id = v_evaluation.organization_id
    and q.position_id = v_evaluation.position_id
    and q.active = true
    and q.status = 'active'
    and q.approval_status = 'approved'
    and q.required = true;

  select count(*) into v_submitted_count from tmp_answers;

  select count(*) into v_required_submitted_count
  from tmp_answers ta
  join public.questions q on q.id = ta.question_id
  where q.required = true;

  if v_expected_count = 0 then
    raise exception 'No approved reference-backed questions are available.';
  end if;

  if v_require_all_questions and v_expected_count <> v_submitted_count then
    raise exception 'All approved reference-backed questions must be answered.';
  end if;

  if not v_require_all_questions and v_required_count <> v_required_submitted_count then
    raise exception 'All required questions must be answered.';
  end if;

  if v_submitted_count = 0 then
    raise exception 'At least one question must be answered.';
  end if;

  if exists (
    select 1
    from tmp_answers ta
    left join public.questions q
      on q.id = ta.question_id
      and q.organization_id = v_evaluation.organization_id
      and q.position_id = v_evaluation.position_id
      and q.active = true
      and q.status = 'active'
      and q.approval_status = 'approved'
    left join public.reference_sources rs
      on rs.id = q.reference_id
      and rs.active = true
      and rs.status = 'active'
    where q.id is null or rs.id is null
  ) then
    raise exception 'Submitted answers include a question that is not approved or reference-backed.';
  end if;

  if v_allow_employee_comments and exists (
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

  if v_allow_employee_comments and exists (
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

grant select, insert, update, delete on public.organization_settings to authenticated;
grant select, insert, update, delete on public.manager_reviews to authenticated;
grant select on public.employee_evaluation_assignments_safe,
  public.employee_questions_safe to authenticated;
grant execute on function public.submit_employee_evaluation(uuid, jsonb) to authenticated;
grant execute on function public.refresh_team_report(uuid, uuid) to authenticated;
