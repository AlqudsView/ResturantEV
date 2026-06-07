"use client";

import { useActionState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitEvaluationFormAction } from "@/lib/actions/evaluations";
import type { EmployeeEvaluationForClient } from "@/types/app";

export function EvaluationForm({
  evaluation
}: {
  evaluation: EmployeeEvaluationForClient;
}) {
  const [state, formAction, pending] = useActionState(
    submitEvaluationFormAction.bind(null, evaluation.id),
    {}
  );

  return (
    <form action={formAction} className="space-y-5">
      {evaluation.questions.map((question, index) => (
        <Card key={question.id} className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-l from-[var(--primary)] to-[#c45a55]" />
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-sm font-black text-[var(--primary)]">
                  {index + 1}
                </span>
                <CardTitle className="pt-1 text-lg leading-8">
                  {question.questionText}
                </CardTitle>
              </div>
              <Badge tone="muted">{question.categoryName}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-2 sm:grid-cols-5" role="radiogroup" aria-label={question.questionText}>
              {question.answerScale.map((option) => (
                <label
                  key={option.value}
                  className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--paper)] px-3 py-3 text-center text-sm font-extrabold transition hover:border-[var(--primary)]/40 hover:bg-[var(--primary-soft)]/40 has-[:checked]:border-[var(--primary)] has-[:checked]:bg-[var(--primary)] has-[:checked]:text-white has-[:checked]:shadow-md"
                >
                  <input
                    required={evaluation.requireAllQuestions || question.required}
                    type="radio"
                    name={`score_${question.id}`}
                    value={option.value}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span>{option.label}</span>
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
                    placeholder="اكتب أي توضيح يساعد الإدارة على فهم إجابتك"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`example_${question.id}`}>مثال اختياري</Label>
                  <Textarea
                    id={`example_${question.id}`}
                    name={`example_${question.id}`}
                    placeholder="إذا اخترت درجة عالية، اذكر مثالاً إن وجد"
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
              بعد الإرسال سيتم قفل التقييم، وستظهر رسالة تأكيد فقط.
            </p>
            {state.error ? (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
                {state.error}
              </p>
            ) : null}
          </div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "جار الإرسال..." : "إرسال التقييم"}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
