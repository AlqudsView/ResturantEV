-- Employee notes and shift examples are optional context at every score.
-- Keep the columns for useful voluntary detail, but never make submission
-- depend on either field.

update public.questions
set
  requires_note_on_low_score = false,
  requires_example_on_high_score = false
where requires_note_on_low_score is true
   or requires_example_on_high_score is true;

update public.evaluations
set overconfidence_flag = false
where overconfidence_flag is true;

create or replace function public.keep_employee_context_optional()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.requires_note_on_low_score := false;
  new.requires_example_on_high_score := false;
  return new;
end;
$$;

drop trigger if exists questions_keep_employee_context_optional
on public.questions;

create trigger questions_keep_employee_context_optional
before insert or update of
  requires_note_on_low_score,
  requires_example_on_high_score
on public.questions
for each row execute function public.keep_employee_context_optional();
