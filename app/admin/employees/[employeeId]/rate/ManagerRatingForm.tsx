"use client";

import { useActionState } from "react";
import { Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { submitManagerRatingAction } from "@/lib/actions/employees";

type Tetrad = { questionId: string; options: Array<{ id: string; text: string }> };

export function ManagerRatingForm({
  assignmentId,
  employeeName,
  positionName,
  tetrads
}: {
  assignmentId: string;
  employeeName: string;
  positionName: string;
  tetrads: Tetrad[];
}) {
  const [state, formAction, pending] = useActionState(
    submitManagerRatingAction.bind(null, assignmentId),
    {}
  );

  return (
    <form action={formAction} className="space-y-5">
      <Card className="border-[var(--primary)]/15 bg-[var(--paper)]">
        <CardContent className="pt-6">
          <p className="text-sm leading-7 text-[var(--muted-foreground)]">
            قيّم <span className="font-black text-[var(--foreground)]">{employeeName}</span> (
            {positionName}) حسب ملاحظتك لسلوكه الفعلي بالشغل — مش حسب رأيه بنفسه. لكل سؤال
            اختر العبارة الأقرب والأبعد عنه.
          </p>
        </CardContent>
      </Card>

      {tetrads.map((tetrad, index) => (
        <Card key={tetrad.questionId} className="overflow-hidden">
          <CardContent className="space-y-2 pt-6">
            <Badge tone="muted">
              {index + 1} / {tetrads.length}
            </Badge>
            {tetrad.options.map((option) => (
              <div
                key={option.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white px-4 py-3"
              >
                <span className="text-base font-extrabold leading-7 text-[var(--foreground)]">
                  {option.text}
                </span>
                <div className="flex shrink-0 gap-2">
                  <label className="flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-black transition hover:border-[var(--primary)]/50 has-[:checked]:border-[var(--primary)] has-[:checked]:bg-[var(--primary)] has-[:checked]:text-white">
                    <input
                      required
                      type="radio"
                      name={`most_${tetrad.questionId}`}
                      value={option.id}
                      className="sr-only"
                    />
                    <ThumbsUp className="h-3.5 w-3.5" />
                    الأقرب
                  </label>
                  <label className="flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-black transition hover:border-[var(--border)] has-[:checked]:border-[var(--foreground)] has-[:checked]:bg-[var(--foreground)] has-[:checked]:text-white">
                    <input
                      required
                      type="radio"
                      name={`least_${tetrad.questionId}`}
                      value={option.id}
                      className="sr-only"
                    />
                    <ThumbsDown className="h-3.5 w-3.5" />
                    الأبعد
                  </label>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
          {state.error ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
              {state.error}
            </p>
          ) : (
            <span className="text-sm text-[var(--muted-foreground)]">
              تقييمك بينحفظ كرأي المدير ويتقارن مع التقييم الذاتي للموظف.
            </span>
          )}
          <Button type="submit" size="lg" disabled={pending}>
            <Send className="h-4 w-4" />
            {pending ? "جار الحفظ..." : "حفظ تقييم المدير"}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
