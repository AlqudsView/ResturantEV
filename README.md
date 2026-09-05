# غماس بلدي | نبض الفريق

منصة غماس بلدي الداخلية للتقييم الذاتي والذكاء التشغيلي. الواجهة عربية RTL ومصممة بهوية غماس بلدي لمتابعة جودة الفريق والتشغيل، والمنتج مبني حول قاعدتين حاسمتين:

- كل سؤال يجب أن يكون مرتبطاً بمرجع واضح.
- الموظف لا يستلم نتيجة تقييمه أو تقريره أو ملاحظات الإدارة داخل العميل.

## التشغيل المحلي

1. ثبّت الحزم:

```bash
npm install
```

2. انسخ ملف البيئة:

```bash
cp .env.example .env.local
```

3. أضف قيم Supabase:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENAI_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

`SUPABASE_SERVICE_ROLE_KEY` is required for the admin employee-creation workflow because only server-side privileged code should create Supabase Auth users. Never expose it to the browser.

4. طبّق قاعدة البيانات على Supabase بالترتيب:

```bash
db/migrations/001_initial_schema.sql
db/migrations/002_owner_signup.sql
db/migrations/003_complete_workflow.sql
db/migrations/004_sellable_product_upgrade.sql
db/migrations/005_production_source_of_truth.sql
db/migrations/006_owner_employee_creation_policies.sql
db/migrations/007_repeatable_evaluation_assignments.sql
db/migrations/008_jordanian_arabic_assessments.sql
db/migrations/009_ghmas_baladi_branding.sql
db/migrations/010_playful_employee_questions.sql
db/migrations/011_optional_employee_notes_and_examples.sql
db/migrations/012_secure_employee_password_setup.sql
db/migrations/013_disc_personality_assessment.sql
db/seed.sql
```

### تقييم الشخصية DISC (تطوير وكوتشينج)

بعد تطبيق `013`، يمكن تحويل أسئلة المناصب إلى تقييم شخصية DISC (٢٢ سؤال اختيار
إجباري Most/Least + ٣ أسئلة تحقق صدق لكل منصب). المصدر `db/disc-bank.json` والمواصفة
البشرية `db/disc-assessment-bank.md`.

```bash
npm run check:disc   # تحقق بدون كتابة
npm run seed:disc    # يؤرشف أسئلة المنصب القديمة ويثبّت تقييم DISC
```

الموظف يشوف نمطه ونقاط قوته/تطويره بدون أرقام (`coaching_profile_safe`)، والإدارة تشوف
البروفايل الكامل والملاءمة للمنصب (`/admin/disc-profiles`).

Employee passwords are stored only by Supabase Auth. The admin employee form
creates the account without a password and emails the employee a one-time setup
link. Migration `012` clears and removes the legacy `temporary_password` and
`invite_token` columns. Add the production `/reset-password` URL to the allowed
Supabase Auth redirect URLs.

`db/seed.sql` no longer inserts demo records. Default restaurant positions, references, settings, and starter questions are created through `seed_restaurant_defaults()` and are run automatically by `complete_owner_signup()` for new organizations.

Run the schema compatibility check after applying the migrations:

```bash
npm run check:db
```

The current question-bank source of truth is:

```bash
db/question-bank.json
```

Validate the bank and preview the database changes without writing:

```bash
npm run check:question-bank
```

To replace the active questions with exactly 25 reference-backed Jordanian
Arabic questions for each position:

```bash
npm run seed:restaurant-questions
```

If the database has more than one organization, set
`RESTAURANT_ORGANIZATION_ID` before running the command.

The importer preserves existing position IDs, archives replaced questions so
completed evaluation history remains readable, and can be run repeatedly
without creating duplicate active questions.

5. شغّل التطبيق:

```bash
npm run dev
```

## حماية الأسئلة المرجعية

جدول `questions` يحتوي على `reference_id not null` مع مفتاح أجنبي إلى `reference_sources`.

يوجد trigger باسم `questions_reference_required` يستدعي `enforce_reference_backed_question()` قبل أي إضافة أو تعديل. هذا يمنع:

- سؤال بدون مرجع.
- سؤال مربوط بمرجع من مؤسسة مختلفة.
- سؤال مربوط بمرجع غير نشط.
- سؤال معتمد ونشط بدون purpose أو risk signal أو recommendation logic.

واجهة الموظف لا تقرأ جدول `questions` مباشرة. بدلاً من ذلك تستخدم view باسم `employee_questions_safe`، وهي تعرض فقط نص السؤال والفئة وخيارات الإجابة للأسئلة المعتمدة والنشطة والمربوطة بمراجع نشطة. لا تعرض المرجع، الوزن، حدود الخطر، أو منطق توصيات الإدارة.

## إخفاء نتائج الموظفين

الموظف لا يقرأ جدول `evaluations` مباشرة. صفحة الموظف تستخدم view باسم `employee_evaluation_assignments_safe`، والحقول فيها محدودة إلى:

- رقم التقييم
- الحالة
- اسم الدورة
- الفرع
- المنصب
- مواعيد البداية والنهاية
- تاريخ الإرسال

لا توجد في هذا المسار أي حقول مثل:

- `total_score`
- `score_percentage`
- `risk_level`
- `consistency_score`
- `overconfidence_flag`
- `admin_notes`
- team reports

نتائج الإدارة تظهر من views منفصلة:

- `admin_evaluation_results`
- `admin_evaluation_answers`

هذه views تستخدم `is_admin_for_org()` حتى لا تظهر إلا لـ `platform_owner`, `org_owner`, `admin`, أو `branch_manager` داخل الفرع المسموح.

## سياسات RLS

كل الجداول الحساسة عليها RLS. أهم القواعد:

- الموظف يقرأ ملفه الشخصي وسجل الموظف المرتبط به فقط.
- الموظف لا يملك policy لقراءة نتائج التقييم من جدول `evaluations`.
- الموظف يرسل الإجابات عبر RPC آمنة باسم `submit_employee_evaluation`.
- الإدارة تقرأ بيانات المؤسسة فقط، ومدير الفرع يقرأ فرعه فقط.
- أسئلة ومراجع المؤسسة متاحة للإدارة فقط.
- تقارير الفريق متاحة للإدارة فقط.

## منطق التسجيل

الدالة `submit_employee_evaluation()` داخل قاعدة البيانات:

1. تتحقق أن التقييم يخص الموظف الحالي.
2. تتحقق أن كل الأسئلة المعتمدة والمبنية على مراجع تمت الإجابة عنها.
3. تحفظ الملاحظات والأمثلة عند إضافتها، وتبقيها اختيارية في جميع الدرجات.
4. تحفظ الإجابات.
5. تحسب النتيجة الموزونة.
6. تحدد مستوى الخطر:
   - 85-100: قوي
   - 70-84: جيد
   - 55-69: بحاجة تحسين
   - أقل من 55: عالي الخطورة
8. تحدث تقرير الفريق.

النتيجة لا ترجع من الدالة إلى العميل. بعد الإرسال، يتم تحويل الموظف إلى صفحة التأكيد فقط.

## إكمال تقرير الفريق

`refresh_team_report()` تحسب:

- عدد التقييمات المطلوبة.
- عدد التقييمات المرسلة.
- نسبة الاكتمال.
- متوسط الفريق.
- حالة التقرير.

إذا كان عدد الإرسالات يساوي العدد المطلوب، يصبح التقرير `final`. قبل ذلك يبقى `incomplete`، مع السماح للإدارة برؤية نتائج الأفراد فوراً.

## المسارات الأساسية

- `/` الصفحة العامة.
- `/login` تسجيل الدخول.
- `/signup` إنشاء حساب صاحب مطعم أو مؤسسة.
- `/employee/login` دخول الموظف.
- `/employee` واجهة الموظف الآمنة.
- `/employee/evaluations/[evaluationId]` التقييم بدون نتائج.
- `/admin/dashboard` لوحة الإدارة.
- `/admin/employees` إنشاء حساب موظف وتعيين تقييم نشط.
- `/admin/questions` بنك الأسئلة المرجعية.
- `/admin/evaluations/[evaluationId]` نتيجة فردية للإدارة فقط.
- `/admin/team-reports/[cycleId]` تقرير الفريق.
## Current admin workflow routes

- `/admin/branches`
- `/admin/positions`
- `/admin/references`
- `/admin/questions`
- `/admin/evaluation-cycles`
- `/admin/employees`
- `/admin/reviews`
- `/admin/reports`
- `/admin/settings`

## نسبة توافق الفريق

تعرض لوحة الإدارة نسبة توافق الفريق للدورة النشطة، أو لأحدث دورة غير مؤرشفة عند عدم وجود دورة نشطة. يعتمد المؤشر على آخر تقييم مكتمل لكل موظف داخل الدورة، لذلك لا تمنح التقييمات المتكررة وزنا إضافيا للموظف نفسه.

المعادلة:

- 30% متوسط أداء الفريق.
- 35% تقارب النتائج الكلية بين الموظفين.
- 25% اتساق نتائج معايير التقييم بين الموظفين.
- 10% نسبة اكتمال التقييمات المطلوبة.

يتم حساب تقارب النتائج من الانحراف المعياري: كل نقطة انحراف تخصم ثلاث نقاط من درجة الاتساق، مع إبقاء النتيجة بين 0% و100%. لا تظهر نسبة نهائية قبل وجود نتيجتين مكتملتين على الأقل.

بعد حساب المعادلة يتم تطبيق سقف ثقة عند نقص البيانات: إذا كان اكتمال التقييمات أقل من 60% لا تتجاوز النتيجة 69%، وإذا كان أقل من 80% لا تتجاوز النتيجة 84%. الهدف أن لا تبدو نتيجة الفريق ممتازة اعتمادا على عينة صغيرة.

تعرض اللوحة أيضا مستوى الثقة بالبيانات، وأهم المشكلات التشغيلية مع حل مباشر لكل مشكلة، ومنها:

- نقص التقييمات المكتملة.
- اتساع الفجوة بين أعلى وأقل نتيجة.
- انخفاض متوسط أداء الفريق.
- ضعف جماعي أو تفاوت كبير في معيار محدد.
- وجود فجوة واضحة بين الفروع.
- حاجة موظف إلى دعم فردي مقارنة بمستوى الفريق.

هذا المؤشر إداري فقط. لا تتم إعادة نتيجة الموظف أو تفاصيل توافق الفريق إلى واجهة الموظف.
