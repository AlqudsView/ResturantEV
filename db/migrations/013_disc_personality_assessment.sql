-- 013_disc_personality_assessment.sql
-- Adds a DISC personality assessment alongside the existing rating model.
-- Additive and idempotent: the legacy rating questions, scoring, and views are
-- left untouched. DISC scoring lives in its own RPC (submit_disc_assessment) so
-- the existing submit_employee_evaluation path has zero behaviour change.
--
-- Source of truth for content: db/disc-assessment-bank.md
-- Apply on a Supabase branch first, then run scripts/import-question-bank.mjs.

begin;

-- ---------------------------------------------------------------------------
-- 1. Question types: allow DISC tetrads. answer_scale_id is irrelevant for a
--    tetrad (it has no 1..5 scale), so relax the NOT NULL. answer_value on a
--    response is likewise null for tetrads (the answer is two option ids).
-- ---------------------------------------------------------------------------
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
      and t.relname = 'questions'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%answer_type%'
  loop
    execute format('alter table public.questions drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.questions
  add constraint questions_answer_type_check
  check (answer_type in ('rating_1_5', 'yes_no', 'text', 'disc_tetrad'));

alter table public.questions alter column answer_scale_id drop not null;

alter table public.questions
  add column if not exists validity_role text
  check (validity_role is null or validity_role in ('social_desirability', 'honesty'));

-- ---------------------------------------------------------------------------
-- 2. DISC type on categories. The 4 categories per position (D/I/S/C) carry the
--    type; the rating model leaves disc_type null.
-- ---------------------------------------------------------------------------
alter table public.evaluation_categories
  add column if not exists disc_type text
  check (disc_type is null or disc_type in ('D', 'I', 'S', 'C'));

-- ---------------------------------------------------------------------------
-- 3. Options for a tetrad: exactly 4 statements per question, one per DISC type.
-- ---------------------------------------------------------------------------
create table if not exists public.question_options (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  disc_type text not null check (disc_type in ('D', 'I', 'S', 'C')),
  option_text_ar text not null,
  sort_order integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (question_id, disc_type)
);

create index if not exists question_options_question_idx
  on public.question_options (question_id);

drop trigger if exists question_options_updated_at on public.question_options;
create trigger question_options_updated_at
before update on public.question_options
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Responses: a tetrad answer is a most/least pair. answer_value stays for the
--    rating model and validity items; tetrads leave it null.
-- ---------------------------------------------------------------------------
alter table public.evaluation_responses alter column answer_value drop not null;

alter table public.evaluation_responses
  add column if not exists most_option_id uuid references public.question_options(id) on delete set null,
  add column if not exists least_option_id uuid references public.question_options(id) on delete set null;

-- 4b. Discriminate DISC scores from legacy rating scores so each stays in its own
--     views (DISC must not appear in the rating dashboard / review queue, and rating
--     must not appear in the DISC profile screen). Existing rows default to 'rating'.
alter table public.evaluation_scores
  add column if not exists kind text not null default 'rating'
  check (kind in ('rating', 'disc'));

-- ---------------------------------------------------------------------------
-- 5. Per-position ideal DISC blend (the only thing that differs per position).
-- ---------------------------------------------------------------------------
create table if not exists public.position_fit_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  position_id uuid not null references public.positions(id) on delete cascade,
  primary_type text not null check (primary_type in ('D', 'I', 'S', 'C')),
  secondary_type text not null check (secondary_type in ('D', 'I', 'S', 'C')),
  watch_type text check (watch_type is null or watch_type in ('D', 'I', 'S', 'C')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (position_id)
);

drop trigger if exists position_fit_profiles_updated_at on public.position_fit_profiles;
create trigger position_fit_profiles_updated_at
before update on public.position_fit_profiles
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Employee-safe options view: the 4 statements, WITHOUT leaking disc_type
--    (the employee must not see which option maps to which trait).
-- ---------------------------------------------------------------------------
create or replace view public.employee_question_options_safe as
select
  o.id,
  a.id as assignment_id,
  o.question_id,
  o.organization_id,
  o.option_text_ar,
  o.sort_order
from public.question_options o
join public.questions q on q.id = o.question_id
join public.evaluation_assignments a on a.position_id = q.position_id
join public.employees emp on emp.id = a.employee_id
join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
where emp.profile_id = auth.uid()
  and emp.active = true
  and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  and a.status in ('pending', 'in_progress')
  and q.organization_id = a.organization_id
  and q.active = true
  and q.approval_status = 'approved'
  and q.answer_type = 'disc_tetrad';

-- ---------------------------------------------------------------------------
-- 6b. Redefine employee_questions_safe with a LEFT JOIN to answer_scales so
--     DISC tetrads (which have no 1..5 scale) are not dropped. Adds answer_type
--     so the client can branch tetrad vs rating. All other columns unchanged.
-- ---------------------------------------------------------------------------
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
left join public.answer_scales s on s.id = q.answer_scale_id
where emp.profile_id = auth.uid()
  and emp.active = true
  and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  and a.status in ('pending', 'in_progress')
  and q.organization_id = a.organization_id
  and q.active = true
  and q.approval_status = 'approved';

-- ---------------------------------------------------------------------------
-- 7. DISC scoring RPC. Isolated from submit_employee_evaluation.
--    p_answers  : jsonb [{question_id, most_option_id, least_option_id}]
--    p_validity : jsonb [{question_id, score}]   (agree 1..5 items)
--    Scoring: most = +2, least = -1 per DISC type, normalized to 0..100.
-- ---------------------------------------------------------------------------
create or replace function public.submit_disc_assessment(
  p_evaluation_id uuid,
  p_answers jsonb,
  p_validity jsonb default '[]'::jsonb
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
  v_profile jsonb;
  v_primary text;
  v_secondary text;
  v_reliable boolean := true;
  v_min numeric;   -- theoretical floor: least in every block (= -N)
  v_span numeric;  -- range from -N .. +2N (= 3N); derived, not hardcoded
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

  create temporary table tmp_disc (
    question_id uuid primary key,
    most_option_id uuid not null,
    least_option_id uuid not null
  ) on commit drop;

  insert into tmp_disc (question_id, most_option_id, least_option_id)
  select question_id, most_option_id, least_option_id
  from jsonb_to_recordset(p_answers) as x(
    question_id uuid,
    most_option_id uuid,
    least_option_id uuid
  );

  -- Every approved tetrad for this position must be answered, and most <> least.
  select count(*) into v_expected
  from public.questions q
  join public.reference_sources rs on rs.id = q.reference_id and rs.active = true
  where q.organization_id = v_assignment.organization_id
    and q.position_id = v_assignment.position_id
    and q.active = true
    and q.approval_status = 'approved'
    and q.answer_type = 'disc_tetrad';

  select count(*) into v_answered from tmp_disc;

  if v_expected = 0 then
    raise exception 'No active DISC tetrads exist for this assignment.';
  end if;
  if v_answered <> v_expected then
    raise exception 'All DISC items must be answered.';
  end if;
  if exists (select 1 from tmp_disc where most_option_id = least_option_id) then
    raise exception 'Most and least selections must differ.';
  end if;

  -- Normalization range derived from the number of tetrads (matches lib/scoring/disc-score.ts).
  v_min := -v_expected;
  v_span := 3 * v_expected;

  -- Both option ids must belong to their own question and this position.
  if exists (
    select 1 from tmp_disc d
    where not exists (
      select 1 from public.question_options o
      where o.id = d.most_option_id and o.question_id = d.question_id
        and o.organization_id = v_assignment.organization_id
    )
    or not exists (
      select 1 from public.question_options o
      where o.id = d.least_option_id and o.question_id = d.question_id
        and o.organization_id = v_assignment.organization_id
    )
  ) then
    raise exception 'Submitted options do not match their question.';
  end if;

  -- Persist raw responses (most/least). answer_value stays null for tetrads.
  delete from public.evaluation_responses
  where assignment_id = p_evaluation_id and respondent_type = 'self';

  insert into public.evaluation_responses (
    organization_id, assignment_id, employee_id, question_id,
    answer_value, most_option_id, least_option_id, respondent_type
  )
  select
    v_assignment.organization_id, p_evaluation_id, v_assignment.employee_id,
    d.question_id, null, d.most_option_id, d.least_option_id, 'self'
  from tmp_disc d;

  -- Raw DISC totals: +2 for "most", -1 for "least" per type.
  with picks as (
    select om.disc_type as most_type, ol.disc_type as least_type
    from tmp_disc d
    join public.question_options om on om.id = d.most_option_id
    join public.question_options ol on ol.id = d.least_option_id
  ),
  totals as (
    select t.code,
      coalesce(sum(case when p.most_type = t.code then 2 else 0 end), 0)
      + coalesce(sum(case when p.least_type = t.code then -1 else 0 end), 0) as raw
    from (values ('D'), ('I'), ('S'), ('C')) as t(code)
    left join picks p on true
    group by t.code
  )
  select jsonb_object_agg(
           code,
           round(greatest(0, least(100, ((raw - v_min) / v_span) * 100)), 1)
         )
    into v_profile
  from totals;

  -- Primary / secondary by raw rank.
  with picks as (
    select om.disc_type as most_type, ol.disc_type as least_type
    from tmp_disc d
    join public.question_options om on om.id = d.most_option_id
    join public.question_options ol on ol.id = d.least_option_id
  ),
  totals as (
    select t.code,
      coalesce(sum(case when p.most_type = t.code then 2 else 0 end), 0)
      + coalesce(sum(case when p.least_type = t.code then -1 else 0 end), 0) as raw
    from (values ('D'), ('I'), ('S'), ('C')) as t(code)
    left join picks p on true
    group by t.code
  ),
  ranked as (select code, row_number() over (order by raw desc, code) as rn from totals)
  select max(case when rn = 1 then code end), max(case when rn = 2 then code end)
    into v_primary, v_secondary
  from ranked;

  -- Validity flags from the agree-scale items (excluded from the profile).
  if jsonb_typeof(p_validity) = 'array' and jsonb_array_length(p_validity) > 0 then
    select bool_and(ok) into v_reliable
    from (
      select case
        when q.validity_role = 'social_desirability' and v.score >= 4 then false
        when q.validity_role = 'honesty' and v.score <= 2 then false
        else true
      end as ok
      from jsonb_to_recordset(p_validity) as v(question_id uuid, score integer)
      join public.questions q on q.id = v.question_id
      where q.validity_role is not null
    ) flags;
    v_reliable := coalesce(v_reliable, true);
  end if;

  insert into public.evaluation_scores (
    organization_id, assignment_id, employee_id,
    total_score, category_scores, result_label, recommendation, kind
  ) values (
    v_assignment.organization_id, p_evaluation_id, v_assignment.employee_id,
    coalesce((v_profile ->> v_primary)::numeric, 0),
    coalesce(v_profile, '{}'::jsonb),
    v_primary || '+' || v_secondary,
    case when v_reliable then 'reliable' else 'بحاجة تأكيد' end,
    'disc'
  )
  on conflict (assignment_id) do update
    set total_score = excluded.total_score,
        category_scores = excluded.category_scores,
        result_label = excluded.result_label,
        recommendation = excluded.recommendation,
        kind = 'disc',
        updated_at = now();

  update public.evaluation_assignments
    set status = 'submitted',
        started_at = coalesce(started_at, now()),
        submitted_at = now()
  where id = p_evaluation_id;

  insert into public.audit_logs (
    organization_id, actor_profile_id, action, entity_type, entity_id, metadata
  ) values (
    v_assignment.organization_id, auth.uid(), 'submit_disc_assessment',
    'evaluation_assignment', p_evaluation_id,
    jsonb_build_object('client_result_payload', false)
  );

  -- Intentionally NOT calling refresh_team_report: team performance reports are a
  -- rating-model concept and a DISC personality profile has no "team score".
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Coaching-safe view (Option 3): the employee sees their blend + reliability,
--    but NO numbers and no per-type scores.
-- ---------------------------------------------------------------------------
create or replace view public.coaching_profile_safe as
select
  a.id as assignment_id,
  a.organization_id,
  a.employee_id,
  p.name_ar as position_name,
  split_part(s.result_label, '+', 1) as primary_type,
  split_part(s.result_label, '+', 2) as secondary_type,
  (s.recommendation = 'reliable') as reliable,
  fp.primary_type as ideal_primary,
  fp.secondary_type as ideal_secondary
from public.evaluation_assignments a
join public.employees emp on emp.id = a.employee_id
join public.positions p on p.id = a.position_id
join public.evaluation_scores s on s.assignment_id = a.id
left join public.position_fit_profiles fp on fp.position_id = a.position_id
where emp.profile_id = auth.uid()
  and emp.active = true
  and coalesce(emp.status, emp.employment_status, 'active') = 'active'
  and a.status in ('submitted', 'reviewed', 'closed');

-- ---------------------------------------------------------------------------
-- 9. Admin full DISC profile (management sees everything).
-- ---------------------------------------------------------------------------
create or replace view public.admin_disc_profiles as
select
  a.id as assignment_id,
  a.organization_id,
  emp.full_name as employee_name,
  b.name_ar as branch_name,
  p.name_ar as position_name,
  s.category_scores as disc_scores,
  split_part(s.result_label, '+', 1) as primary_type,
  split_part(s.result_label, '+', 2) as secondary_type,
  (s.recommendation = 'reliable') as reliable,
  fp.primary_type as ideal_primary,
  fp.secondary_type as ideal_secondary,
  fp.watch_type as ideal_watch,
  a.submitted_at
from public.evaluation_assignments a
join public.employees emp on emp.id = a.employee_id
join public.branches b on b.id = a.branch_id
join public.positions p on p.id = a.position_id
join public.evaluation_scores s on s.assignment_id = a.id
left join public.position_fit_profiles fp on fp.position_id = a.position_id
where a.status in ('submitted', 'reviewed', 'closed')
  and s.kind = 'disc'
  and public.is_admin_for_org(a.organization_id, a.branch_id);

-- ---------------------------------------------------------------------------
-- 9b. Keep DISC submissions OUT of the rating-oriented results view (which feeds the
--     dashboard "latest submissions" and the /admin/reviews queue). Definition copied
--     from migration 007 with a single added filter: exclude kind = 'disc'.
-- ---------------------------------------------------------------------------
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
  and coalesce(s.kind, 'rating') <> 'disc'
  and public.is_admin_for_org(a.organization_id, a.branch_id);

-- ---------------------------------------------------------------------------
-- 10. RLS + grants for the new tables/views.
-- ---------------------------------------------------------------------------
alter table public.question_options enable row level security;
alter table public.position_fit_profiles enable row level security;

drop policy if exists admin_manage_question_options on public.question_options;
create policy admin_manage_question_options on public.question_options
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

drop policy if exists admin_manage_position_fit_profiles on public.position_fit_profiles;
create policy admin_manage_position_fit_profiles on public.position_fit_profiles
for all using (public.is_admin_for_org(organization_id))
with check (public.is_admin_for_org(organization_id));

grant select, insert, update, delete on public.question_options to authenticated;
grant select, insert, update, delete on public.position_fit_profiles to authenticated;
grant all privileges on public.question_options, public.position_fit_profiles to service_role;

grant select on public.employee_question_options_safe,
  public.coaching_profile_safe,
  public.admin_disc_profiles to authenticated;
grant select on public.employee_question_options_safe,
  public.coaching_profile_safe,
  public.admin_disc_profiles to service_role;

grant execute on function public.submit_disc_assessment(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.submit_disc_assessment(uuid, jsonb, jsonb) to service_role;

commit;
