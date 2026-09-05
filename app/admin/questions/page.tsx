import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteQuestionAction } from "@/lib/actions/admin-crud";
import { requireAdminProfile } from "@/lib/auth/session";
import { getQuestionFormOptions, getQuestionsForAdmin } from "@/lib/data/admin";
import { QuestionForm } from "./QuestionForm";

export default async function QuestionsPage({
  searchParams
}: {
  searchParams: Promise<{ position?: string }>;
}) {
  const profile = await requireAdminProfile();
  const options = await getQuestionFormOptions(profile);
  const requestedPosition = (await searchParams).position;
  const selectedPositionId = options.positions.some(
    (position) => position.id === requestedPosition
  )
    ? requestedPosition
    : options.positions[0]?.id;
  const questions = await getQuestionsForAdmin(profile, selectedPositionId);
  const selectedPosition = options.positions.find(
    (position) => position.id === selectedPositionId
  );

  const setupReady = options.positions.length > 0 && options.references.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">بنك الأسئلة</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          كل سؤال هنا يجب أن يكون مرتبطا بمنصب ومعيار مرجعي حتى يبقى التقييم قابلا للدفاع والتطوير.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>إضافة سؤال</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!setupReady ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
              تحتاج منصبا ومعيارا نشطين قبل إضافة الأسئلة.
            </p>
          ) : null}
          <QuestionForm options={options} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>الأسئلة المعتمدة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            method="get"
            className="flex flex-col gap-3 rounded-xl bg-[var(--muted)] p-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-2">
              <label htmlFor="question-position-filter" className="text-sm font-bold">
                عرض أسئلة منصب
              </label>
              <select
                id="question-position-filter"
                name="position"
                defaultValue={selectedPositionId}
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
              >
                {options.positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="h-11 rounded-xl bg-[var(--primary)] px-5 text-sm font-bold text-white"
            >
              عرض الأسئلة
            </button>
          </form>
          {selectedPosition ? (
            <p className="text-sm font-semibold text-[var(--muted-foreground)]">
              {selectedPosition.name}: {questions.length} سؤالاً
            </p>
          ) : null}
          {questions.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد أسئلة بعد.
            </p>
          ) : null}
          {questions.map((question) => (
            <div key={question.id} className="rounded-2xl border border-[var(--border)] bg-white p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={question.active ? "success" : "muted"}>
                      {question.status === "active" ? "نشط" : "غير نشط"}
                    </Badge>
                    <Badge tone="default">{question.positionName}</Badge>
                    <Badge tone="muted">{question.referenceTitle}</Badge>
                  </div>
                  <h3 className="text-base font-black leading-7">{question.questionText}</h3>
                  {question.options.length > 0 ? (
                    <ul className="mt-1 grid gap-1.5 sm:grid-cols-2">
                      {question.options.map((option, index) => (
                        <li
                          key={index}
                          className="rounded-xl bg-[var(--muted)] px-3 py-2 text-sm font-semibold text-[var(--foreground)]"
                        >
                          {option}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {question.categoryName} - الوزن {question.weight} - ترتيب {question.sortOrder}
                  </p>
                </div>
                <ConfirmActionButton
                  id={question.id}
                  action={deleteQuestionAction}
                  message="هل تريد تعطيل أو حذف هذا السؤال؟"
                />
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-bold text-[var(--primary)]">
                  تعديل السؤال
                </summary>
                <div className="mt-4">
                  <QuestionForm question={question} options={options} />
                </div>
              </details>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
