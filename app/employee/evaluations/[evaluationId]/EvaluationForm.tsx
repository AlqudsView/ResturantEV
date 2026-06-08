"use client";

import { useActionState } from "react";
import { CheckCircle2, Send, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitEvaluationFormAction } from "@/lib/actions/evaluations";
import type { EmployeeEvaluationForClient } from "@/types/app";

function questionEmoji(questionText: string) {
  const first = Array.from(questionText.trim())[0];
  return first && /[^\p{Letter}\p{Number}\s]/u.test(first) ? first : "⭐";
}

function cleanQuestionText(questionText: string) {
  const parts = Array.from(questionText.trim());
  if (parts.length === 0) return questionText;
  return /[^\p{Letter}\p{Number}\s]/u.test(parts[0])
    ? parts.slice(1).join("").trim()
    : questionText;
}

export function EvaluationForm({
  evaluation
}: {
  evaluation: EmployeeEvaluationForClient;
}) {
  const [state, formAction, pending] = useActionState(
    submitEvaluationFormAction.bind(null, evaluation.id),
    {}
  );
  const totalQuestions = evaluation.questions.length;

  return (
    <form action={formAction} className="space-y-5">
      <Card className="overflow-hidden border-[var(--primary)]/15 bg-[var(--paper)]">
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-black text-[var(--primary)]">
              <Sparkles className="h-4 w-4" />
              تقييم سريع وواضح
            </div>
            <p className="mt-2 text-sm leading-7 text-[var(--muted-foreground)]">
              جاوب حسب اللي يصير معك بالشفت فعليا. الإجابات تساعد الإدارة تشوف
              وين الدعم والتدريب مطلوب.
            </p>
          </div>
          <Badge tone="default">{totalQuestions} سؤال</Badge>
        </CardContent>
      </Card>

      {evaluation.questions.map((question, index) => (
        <Card key={question.id} className="overflow-hidden">
          <CardContent className="space-y-5 pt-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-2xl">
                  {questionEmoji(question.questionText)}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="muted">
                      {index + 1} / {totalQuestions}
                    </Badge>
                    <Badge tone="default">{question.categoryName}</Badge>
                  </div>
                  <h3 className="mt-3 text-xl font-black leading-9 text-[var(--foreground)]">
                    {cleanQuestionText(question.questionText)}
                  </h3>
                </div>
              </div>
            </div>

            <div
              className="grid gap-2 sm:grid-cols-5"
              role="radiogroup"
              aria-label={question.questionText}
            >
              {question.answerScale.map((option) => (
                <label
                  key={option.value}
                  className="group relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-white px-3 py-3 text-center text-sm font-extrabold transition hover:-translate-y-0.5 hover:border-[var(--primary)]/50 hover:bg-[var(--primary-soft)]/35 has-[:checked]:border-[var(--primary)] has-[:checked]:bg-[var(--primary)] has-[:checked]:text-white has-[:checked]:shadow-[0_14px_32px_rgba(152,40,40,0.2)]"
                >
                  <input
                    required={evaluation.requireAllQuestions || question.required}
                    type="radio"
                    name={`score_${question.id}`}
                    value={option.value}
                    className="sr-only"
                  />
                  <span className="text-base leading-7">{option.label}</span>
                  <CheckCircle2 className="h-4 w-4 opacity-0 transition group-has-[:checked]:opacity-100" />
                </label>
              ))}
            </div>

            {evaluation.allowEmployeeComments ? (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`note_${question.id}`}>ملاحظة اختيارية</Label>
                  <Textarea
                    id={`note_${question.id}`}
                    name={`note_${question.id}`}
                    placeholder="مثلا: شو اللي ساعدك أو شو اللي صعّب عليك؟"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`example_${question.id}`}>مثال من الشفت</Label>
                  <Textarea
                    id={`example_${question.id}`}
                    name={`example_${question.id}`}
                    placeholder="اكتب موقف بسيط إذا عندك مثال واضح."
                  />
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <p className="text-sm leading-6 text-[var(--muted-foreground)]">
              بعد الإرسال ستظهر رسالة تأكيد فقط، ولن تظهر نتيجتك في واجهة الموظف.
            </p>
            {state.error ? (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
                {state.error}
              </p>
            ) : null}
          </div>
          <Button type="submit" size="lg" disabled={pending}>
            <Send className="h-4 w-4" />
            {pending ? "جار الإرسال..." : "إرسال التقييم"}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
