-- Friendlier employee questions with varied answer scales.
-- Keeps every question reference-backed and keeps scoring numeric 1-5.

create temporary table if not exists tmp_playful_answer_scales (
  scale_key text primary key,
  scale_name text not null,
  labels jsonb not null
) on commit drop;

insert into tmp_playful_answer_scales (scale_key, scale_name, labels)
values
  ('frequency', 'مقياس التكرار اليومي الممتع', '[
    {"value":1,"label":"🚫 ولا مرة"},
    {"value":2,"label":"🌙 نادرا"},
    {"value":3,"label":"🙂 أحيانا"},
    {"value":4,"label":"💪 غالبا"},
    {"value":5,"label":"⭐ دائما"}
  ]'::jsonb),
  ('confidence', 'مقياس الثقة بالمهارة', '[
    {"value":1,"label":"😕 مش متأكد"},
    {"value":2,"label":"🤝 أحتاج مساعدة"},
    {"value":3,"label":"🙂 أقدر غالبا"},
    {"value":4,"label":"💪 واثق"},
    {"value":5,"label":"🚀 أعلّم غيري"}
  ]'::jsonb),
  ('pressure', 'مقياس الأداء وقت الضغط', '[
    {"value":1,"label":"😵 بتلخبط"},
    {"value":2,"label":"😬 بصعوبة"},
    {"value":3,"label":"🙂 بمشي الحال"},
    {"value":4,"label":"💪 بضل ثابت"},
    {"value":5,"label":"🔥 بلمّ الشفت"}
  ]'::jsonb),
  ('action', 'مقياس التصرف عند المشكلة', '[
    {"value":1,"label":"🙈 بتأخر"},
    {"value":2,"label":"👀 أحتاج تذكير"},
    {"value":3,"label":"🙂 أتصرف"},
    {"value":4,"label":"📣 أبلغ بسرعة"},
    {"value":5,"label":"🛠️ أحل وأتابع"}
  ]'::jsonb),
  ('growth', 'مقياس التطوير والتحسن', '[
    {"value":1,"label":"😶 لا أراجع"},
    {"value":2,"label":"👀 إذا تذكرت"},
    {"value":3,"label":"🙂 أتعلم شوي"},
    {"value":4,"label":"📝 أراجع وأعدل"},
    {"value":5,"label":"🌟 أطور الطريقة"}
  ]'::jsonb)
on conflict (scale_key) do update
set scale_name = excluded.scale_name,
    labels = excluded.labels;

insert into public.answer_scales (organization_id, name, labels, min_value, max_value)
select o.id, s.scale_name, s.labels, 1, 5
from public.organizations o
cross join tmp_playful_answer_scales s
where not exists (
  select 1
  from public.answer_scales existing
  where existing.organization_id = o.id
    and existing.name = s.scale_name
);

update public.answer_scales scale
set labels = s.labels,
    min_value = 1,
    max_value = 5
from tmp_playful_answer_scales s
where scale.name = s.scale_name;

create temporary table if not exists tmp_playful_question_templates (
  dimension_key text not null,
  question_no integer not null,
  scale_key text not null,
  question_text_ar text not null,
  requires_note_on_low_score boolean not null,
  requires_example_on_high_score boolean not null,
  primary key (dimension_key, question_no)
) on commit drop;

insert into tmp_playful_question_templates
  (dimension_key, question_no, scale_key, question_text_ar, requires_note_on_low_score, requires_example_on_high_score)
values
  ('safety', 1, 'frequency', '🧼 خلال الشفت، قديش بتخلي مكانك وأدواتك نظيفة وآمنة بدون تذكير؟', true, false),
  ('safety', 2, 'confidence', '💪 لو صار موقف سلامة أو حساسية، قديش بتحس حالك جاهز تتصرف صح؟', true, true),
  ('safety', 3, 'pressure', '🔥 وقت الزحمة، قديش بتحافظ على النظافة والسلامة بدون لخبطة؟', true, false),
  ('safety', 4, 'action', '🛠️ إذا شفت خطر أو تلوث، قديش بتتصرف وتبلغ بسرعة؟', true, false),
  ('safety', 5, 'growth', '🌟 بعد الشفت، قديش بتراجع أخطاء السلامة وتحسن طريقتك؟', false, true),

  ('execution', 1, 'frequency', '⏱️ خلال الشفت، قديش بتخلص مهام منصبك بالترتيب وبدون تذكير؟', true, false),
  ('execution', 2, 'confidence', '💪 لو استلمت مهمة جديدة في منصبك، قديش بتحس حالك جاهز تنفذها صح؟', true, true),
  ('execution', 3, 'pressure', '🔥 وقت الضغط، قديش بتحافظ على سرعة الشغل بدون ما تنسى التفاصيل؟', true, false),
  ('execution', 4, 'action', '🛠️ إذا تأخرت مهمة أو صار نقص، قديش بتتصرف وتبلغ قبل ما تكبر المشكلة؟', true, false),
  ('execution', 5, 'growth', '🌟 بعد الشفت، قديش بتفكر بطريقة تخلي تنفيذ مهامك أسرع وأنظف؟', false, true),

  ('quality', 1, 'frequency', '✨ خلال الشفت، قديش بتراجع جودة شغلك قبل ما يطلع للضيف أو للفريق؟', true, false),
  ('quality', 2, 'confidence', '💪 قديش أنت واثق إن شغلك يطلع بنفس الجودة كل مرة؟', true, true),
  ('quality', 3, 'pressure', '🔥 وقت الزحمة، قديش بتحافظ على الدقة والطعم والشكل بدون استعجال غلط؟', true, false),
  ('quality', 4, 'action', '🛠️ إذا لاحظت خطأ جودة، قديش بتصلحه أو تبلّغ عنه بسرعة؟', true, false),
  ('quality', 5, 'growth', '🌟 قديش بتتعلم من الملاحظات حتى تتحسن جودة شغلك؟', false, true),

  ('service', 1, 'frequency', '🤝 خلال الشفت، قديش بتتواصل بلطف ووضوح مع الفريق أو الضيوف؟', true, false),
  ('service', 2, 'confidence', '💪 قديش بتحس حالك جاهز تتعامل مع سؤال أو ملاحظة من ضيف أو زميل؟', true, true),
  ('service', 3, 'pressure', '🔥 وقت الضغط، قديش بتضل هادي وواضح بالتواصل؟', true, false),
  ('service', 4, 'action', '🛠️ إذا صار سوء فهم، قديش بتوضحه بسرعة وبدون توتر؟', true, false),
  ('service', 5, 'growth', '🌟 قديش بتحسن أسلوبك بالتواصل من ملاحظات الزملاء أو الإدارة؟', false, true),

  ('reliability', 1, 'frequency', '🌱 خلال الشفت، قديش بنقدر نعتمد عليك بالحضور والتسليم والمتابعة؟', true, false),
  ('reliability', 2, 'confidence', '💪 قديش أنت واثق إنك تقدر تمسك مسؤوليتك بدون متابعة مستمرة؟', true, true),
  ('reliability', 3, 'pressure', '🔥 وقت الضغط، قديش بتضل ملتزم وما تترك مهامك معلقة؟', true, false),
  ('reliability', 4, 'action', '🛠️ إذا احتجت مساعدة أو صار تأخير، قديش بتخبر المسؤول بدري؟', true, false),
  ('reliability', 5, 'growth', '🌟 قديش بتشتغل على تطوير نفسك ومساعدة الفريق يتحسن؟', false, true)
on conflict (dimension_key, question_no) do update
set scale_key = excluded.scale_key,
    question_text_ar = excluded.question_text_ar,
    requires_note_on_low_score = excluded.requires_note_on_low_score,
    requires_example_on_high_score = excluded.requires_example_on_high_score;

with parsed_questions as (
  select
    q.id,
    q.organization_id,
    split_part(q.reference_note, ':', 3) as dimension_key,
    nullif(split_part(q.reference_note, ':', 4), '')::integer as question_no
  from public.questions q
  where split_part(q.reference_note, ':', 1) in (
    'restaurant-role-framework-v2-jo',
    'restaurant-role-framework-v3-playful-jo'
  )
)
update public.questions q
set
  question_text_ar = t.question_text_ar,
  answer_scale_id = scale.id,
  reference_note = regexp_replace(
    q.reference_note,
    '^restaurant-role-framework-v2-jo',
    'restaurant-role-framework-v3-playful-jo'
  ),
  question_type = 'scale',
  answer_type = 'rating_1_5',
  required = true,
  active = true,
  status = 'active',
  approval_status = 'approved',
  risk_flag_threshold = 2,
  requires_note_on_low_score = t.requires_note_on_low_score,
  requires_example_on_high_score = t.requires_example_on_high_score,
  evaluation_purpose = 'نقيس هذا المعيار بطريقة سهلة للموظف ومبنية على سلوك يومي واضح.',
  risk_signal_low = 'إجابة منخفضة تعني أن الموظف يحتاج دعما مباشرا أو توضيحا عمليا في هذا المعيار.',
  admin_recommendation_logic = 'راجعوا أضعف سؤال في هذا المعيار، ثم اعطوا تدريب شفت قصير مع مثال عملي وموعد متابعة.'
from parsed_questions pq
join tmp_playful_question_templates t
  on t.dimension_key = pq.dimension_key
 and t.question_no = pq.question_no
join tmp_playful_answer_scales s
  on s.scale_key = t.scale_key
join public.answer_scales scale
  on scale.organization_id = pq.organization_id
 and scale.name = s.scale_name
where q.id = pq.id;

update public.organization_settings
set evaluation_scale_labels = '[
  {"value":1,"label":"🚫 منخفض جدا"},
  {"value":2,"label":"👀 يحتاج دعم"},
  {"value":3,"label":"🙂 مقبول"},
  {"value":4,"label":"💪 جيد"},
  {"value":5,"label":"⭐ ممتاز"}
]'::jsonb;
