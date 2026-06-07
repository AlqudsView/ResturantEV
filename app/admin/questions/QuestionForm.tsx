"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveQuestionAction } from "@/lib/actions/admin-crud";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { QuestionAdminRow, QuestionFormOptions } from "@/lib/data/admin";

export function QuestionForm({
  question,
  options
}: {
  question?: QuestionAdminRow;
  options: QuestionFormOptions;
}) {
  const [state, formAction, pending] = useActionState(saveQuestionAction, {});

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      {question ? <input type="hidden" name="id" value={question.id} /> : null}
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`question-text-ar-${question?.id ?? "new"}`}>السؤال</Label>
        <Textarea
          id={`question-text-ar-${question?.id ?? "new"}`}
          name="question_text_ar"
          defaultValue={question?.questionText ?? ""}
          required
        />
      </div>
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`question-text-en-${question?.id ?? "new"}`}>السؤال بالإنجليزية</Label>
        <Textarea
          id={`question-text-en-${question?.id ?? "new"}`}
          name="question_text_en"
          defaultValue={question?.questionTextEn ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`question-position-${question?.id ?? "new"}`}>المنصب</Label>
        <select
          id={`question-position-${question?.id ?? "new"}`}
          name="position_id"
          defaultValue={question?.positionId ?? ""}
          required
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="" disabled>
            اختر المنصب
          </option>
          {options.positions.map((position) => (
            <option key={position.id} value={position.id}>
              {position.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`question-reference-${question?.id ?? "new"}`}>المرجع / المعيار</Label>
        <select
          id={`question-reference-${question?.id ?? "new"}`}
          name="reference_id"
          defaultValue={question?.referenceId ?? ""}
          required
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="" disabled>
            اختر المرجع
          </option>
          {options.references.map((reference) => (
            <option key={reference.id} value={reference.id}>
              {reference.title} - {reference.category}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`question-type-${question?.id ?? "new"}`}>نوع الإجابة</Label>
        <select
          id={`question-type-${question?.id ?? "new"}`}
          name="answer_type"
          defaultValue={question?.answerType ?? "rating_1_5"}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="rating_1_5">تقييم 1 إلى 5</option>
          <option value="yes_no">نعم / لا</option>
          <option value="text">نص</option>
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`question-weight-${question?.id ?? "new"}`}>الوزن</Label>
        <Input
          id={`question-weight-${question?.id ?? "new"}`}
          name="weight"
          type="number"
          min="0.1"
          max="10"
          step="0.1"
          defaultValue={question?.weight ?? 1}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`question-sort-${question?.id ?? "new"}`}>الترتيب</Label>
        <Input
          id={`question-sort-${question?.id ?? "new"}`}
          name="sort_order"
          type="number"
          min="0"
          step="1"
          defaultValue={question?.sortOrder ?? 100}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`question-status-${question?.id ?? "new"}`}>الحالة</Label>
        <select
          id={`question-status-${question?.id ?? "new"}`}
          name="status"
          defaultValue={question?.status ?? "active"}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="active">نشط</option>
          <option value="inactive">غير نشط</option>
        </select>
      </div>
      <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 py-3 text-sm font-semibold lg:col-span-2">
        <input
          name="required"
          type="checkbox"
          defaultChecked={question?.required ?? true}
          className="h-4 w-4"
        />
        السؤال إلزامي
      </label>
      {state.error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 lg:col-span-2">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 lg:col-span-2">
          {state.success}
        </p>
      ) : null}
      <div className="lg:col-span-2">
        <Button disabled={pending || options.positions.length === 0 || options.references.length === 0}>
          <Save className="h-4 w-4" />
          {pending ? "جار الحفظ..." : question ? "حفظ التعديل" : "إضافة السؤال"}
        </Button>
      </div>
    </form>
  );
}
