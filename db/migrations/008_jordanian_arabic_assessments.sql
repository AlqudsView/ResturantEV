-- Localize assessment labels, results, and automated feedback for Jordanian Arabic.
-- Run after 007_repeatable_evaluation_assignments.sql.

update public.organization_settings
set
  default_language = 'ar',
  evaluation_scale_labels = '[
    {"value":1,"label":"أبدًا"},
    {"value":2,"label":"نادر"},
    {"value":3,"label":"مرات"},
    {"value":4,"label":"غالبًا"},
    {"value":5,"label":"دايمًا"}
  ]'::jsonb;

update public.answer_scales
set
  name = 'مقياس الالتزام بالشغل',
  labels = '[
    {"value":1,"label":"أبدًا"},
    {"value":2,"label":"نادر"},
    {"value":3,"label":"مرات"},
    {"value":4,"label":"غالبًا"},
    {"value":5,"label":"دايمًا"}
  ]'::jsonb;

create or replace function public.score_label_from_percentage(p_percentage numeric)
returns text
language sql
immutable
as $$
  select case
    when p_percentage >= 85 then 'أداء قوي'
    when p_percentage >= 70 then 'أداء منيح'
    when p_percentage >= 55 then 'بحاجة تحسين'
    else 'بحاجة متابعة عاجلة'
  end
$$;

create or replace function public.score_feedback_from_percentage(p_percentage numeric)
returns text
language sql
immutable
as $$
  select case
    when p_percentage >= 85 then
      'أداؤه قوي وواضح. حافظوا على نفس المستوى، واعطوه فرصة يشارك خبرته مع الفريق.'
    when p_percentage >= 70 then
      'أداؤه منيح. ركزوا معه على نقطتين بسيطات للتحسين وتابعوها بالشفتات الجاية.'
    when p_percentage >= 55 then
      'بحاجة خطة تحسين قصيرة وواضحة، مع تدريب عملي ومتابعة قريبة من المسؤول.'
    else
      'بحاجة متابعة إدارية سريعة. حددوا نقاط الضعف، اعملوا تدريب مباشر، واتفقوا على موعد مراجعة قريب.'
  end
$$;

create or replace function public.localize_evaluation_score_jo()
returns trigger
language plpgsql
as $$
begin
  new.result_label := public.score_label_from_percentage(new.total_score);
  new.recommendation := public.score_feedback_from_percentage(new.total_score);
  return new;
end;
$$;

drop trigger if exists evaluation_scores_localize_jo on public.evaluation_scores;
create trigger evaluation_scores_localize_jo
before insert or update of total_score
on public.evaluation_scores
for each row execute function public.localize_evaluation_score_jo();

create or replace function public.localize_team_report_jo()
returns trigger
language plpgsql
as $$
begin
  new.team_status := case
    when new.overall_score is null then null
    else public.score_label_from_percentage(new.overall_score)
  end;
  return new;
end;
$$;

drop trigger if exists team_reports_localize_jo on public.team_reports;
create trigger team_reports_localize_jo
before insert or update of overall_score
on public.team_reports
for each row execute function public.localize_team_report_jo();

create or replace function public.localize_legacy_evaluation_jo()
returns trigger
language plpgsql
as $$
declare
  v_score numeric;
begin
  v_score := coalesce(new.score_percentage, new.total_score);
  if v_score is not null then
    new.risk_level := public.score_label_from_percentage(v_score);
    new.admin_notes := public.score_feedback_from_percentage(v_score);
  end if;
  return new;
end;
$$;

drop trigger if exists evaluations_localize_jo on public.evaluations;
create trigger evaluations_localize_jo
before insert or update of score_percentage, total_score
on public.evaluations
for each row execute function public.localize_legacy_evaluation_jo();

update public.evaluation_scores
set
  result_label = public.score_label_from_percentage(total_score),
  recommendation = public.score_feedback_from_percentage(total_score);

update public.team_reports
set team_status = case
  when overall_score is null then null
  else public.score_label_from_percentage(overall_score)
end;

update public.evaluations
set
  risk_level = public.score_label_from_percentage(coalesce(score_percentage, total_score)),
  admin_notes = public.score_feedback_from_percentage(coalesce(score_percentage, total_score))
where coalesce(score_percentage, total_score) is not null;

grant execute on function public.score_label_from_percentage(numeric) to authenticated, service_role;
grant execute on function public.score_feedback_from_percentage(numeric) to authenticated, service_role;
