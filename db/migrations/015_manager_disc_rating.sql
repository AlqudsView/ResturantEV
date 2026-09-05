-- 015_manager_disc_rating.sql
-- Multi-rater: lets a manager/admin rate an employee on the DISC tetrads. The manager's
-- picks are stored on the SAME assignment as the employee's self-assessment, but with
-- respondent_type = 'manager', so the self and manager profiles can be compared.
-- Profiles are recomputed on read (lib/scoring/disc-score) — no scoring math here.
-- Auth is is_admin_for_org (a manager/admin), NOT the employee.
-- Apply on a Supabase branch first.

begin;

create or replace function public.submit_manager_disc_assessment(
  p_evaluation_id uuid,
  p_answers jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignment public.evaluation_assignments%rowtype;
  v_expected integer;
  v_answered integer;
begin
  select a.* into v_assignment
  from public.evaluation_assignments a
  where a.id = p_evaluation_id;

  if v_assignment.id is null then
    raise exception 'Evaluation assignment not found.';
  end if;

  if not public.is_admin_for_org(v_assignment.organization_id, v_assignment.branch_id) then
    raise exception 'Only a manager or admin can rate an employee.';
  end if;

  create temporary table tmp_mgr (
    question_id uuid primary key,
    most_option_id uuid not null,
    least_option_id uuid not null
  ) on commit drop;

  insert into tmp_mgr (question_id, most_option_id, least_option_id)
  select question_id, most_option_id, least_option_id
  from jsonb_to_recordset(p_answers) as x(
    question_id uuid,
    most_option_id uuid,
    least_option_id uuid
  );

  select count(*) into v_expected
  from public.questions q
  join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
  where q.organization_id = v_assignment.organization_id
    and q.position_id = v_assignment.position_id
    and q.active = true
    and q.approval_status = 'approved'
    and q.answer_type = 'disc_tetrad';

  select count(*) into v_answered from tmp_mgr;

  if v_expected = 0 then
    raise exception 'No active DISC tetrads exist for this assignment.';
  end if;
  if v_answered <> v_expected then
    raise exception 'All DISC items must be answered.';
  end if;
  if exists (select 1 from tmp_mgr where most_option_id = least_option_id) then
    raise exception 'Most and least selections must differ.';
  end if;
  if exists (
    select 1 from tmp_mgr t
    where not exists (
      select 1 from public.question_options o
      where o.id = t.most_option_id and o.question_id = t.question_id
        and o.organization_id = v_assignment.organization_id
    )
    or not exists (
      select 1 from public.question_options o
      where o.id = t.least_option_id and o.question_id = t.question_id
        and o.organization_id = v_assignment.organization_id
    )
  ) then
    raise exception 'Submitted options do not match their question.';
  end if;

  -- Replace this manager's prior rating for the assignment.
  delete from public.evaluation_responses
  where assignment_id = p_evaluation_id and respondent_type = 'manager';

  insert into public.evaluation_responses (
    organization_id, assignment_id, employee_id, question_id,
    answer_value, most_option_id, least_option_id, respondent_type
  )
  select
    v_assignment.organization_id, p_evaluation_id, v_assignment.employee_id,
    t.question_id, null, t.most_option_id, t.least_option_id, 'manager'
  from tmp_mgr t;

  -- Ensure the assignment surfaces in admin_disc_profiles even if the employee hasn't
  -- self-assessed yet. Never overwrites an existing (self) score row.
  insert into public.evaluation_scores (
    organization_id, assignment_id, employee_id, total_score, category_scores, result_label, kind
  ) values (
    v_assignment.organization_id, p_evaluation_id, v_assignment.employee_id,
    0, '{}'::jsonb, 'manager-rated', 'disc'
  )
  on conflict (assignment_id) do nothing;

  insert into public.audit_logs (
    organization_id, actor_profile_id, action, entity_type, entity_id, metadata
  ) values (
    v_assignment.organization_id, auth.uid(), 'submit_manager_disc_rating',
    'evaluation_assignment', p_evaluation_id, jsonb_build_object('respondent', 'manager')
  );
end;
$$;

grant execute on function public.submit_manager_disc_assessment(uuid, jsonb) to authenticated;
grant execute on function public.submit_manager_disc_assessment(uuid, jsonb) to service_role;

commit;
