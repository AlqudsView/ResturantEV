"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveManagerReviewAction } from "@/lib/actions/admin-crud";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ReviewQueueItem } from "@/lib/data/admin";

export function ReviewForm({ item }: { item: ReviewQueueItem }) {
  const [state, formAction, pending] = useActionState(saveManagerReviewAction, {});

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      <input type="hidden" name="assignment_id" value={item.evaluationId} />
      <div className="space-y-2">
        <Label htmlFor={`manager-rating-${item.evaluationId}`}>تقييم المدير</Label>
        <select
          id={`manager-rating-${item.evaluationId}`}
          name="manager_rating"
          defaultValue={item.existingReview?.managerRating ?? 3}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="1">1 - ضعيف جدا</option>
          <option value="2">2 - ضعيف</option>
          <option value="3">3 - مقبول</option>
          <option value="4">4 - جيد</option>
          <option value="5">5 - ممتاز</option>
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`recommendation-${item.evaluationId}`}>التوصية النهائية</Label>
        <select
          id={`recommendation-${item.evaluationId}`}
          name="final_recommendation"
          defaultValue={item.existingReview?.finalRecommendation ?? "train"}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="keep">استمرار</option>
          <option value="train">تدريب</option>
          <option value="promote">ترقية</option>
          <option value="warning">تنبيه</option>
          <option value="reassign">إعادة توزيع</option>
        </select>
      </div>
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`comments-${item.evaluationId}`}>تعليقات المدير</Label>
        <Textarea
          id={`comments-${item.evaluationId}`}
          name="comments"
          defaultValue={item.existingReview?.comments ?? ""}
        />
      </div>
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`plan-${item.evaluationId}`}>خطة التحسين</Label>
        <Textarea
          id={`plan-${item.evaluationId}`}
          name="improvement_plan"
          defaultValue={item.existingReview?.improvementPlan ?? ""}
        />
      </div>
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
        <Button disabled={pending}>
          <Save className="h-4 w-4" />
          {pending ? "جار الحفظ..." : "حفظ مراجعة المدير"}
        </Button>
      </div>
    </form>
  );
}
