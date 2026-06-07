import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getSubmittedEvaluationsForReview } from "@/lib/data/admin";
import { ReviewForm } from "./ReviewForm";

export default async function ReviewsPage() {
  const profile = await requireAdminProfile();
  const reviews = await getSubmittedEvaluationsForReview(profile);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">مراجعات المدير</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          راجع التقييمات المرسلة وأضف تقييم المدير وخطة التحسين والتوصية النهائية.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>قائمة المراجعة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {reviews.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد تقييمات مرسلة بانتظار المراجعة.
            </p>
          ) : null}
          {reviews.map((item) => (
            <div key={item.evaluationId} className="rounded-2xl border border-[var(--border)] bg-white p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black">{item.employeeName}</h3>
                    <Badge tone={item.existingReview ? "success" : "warning"}>
                      {item.existingReview ? "تمت المراجعة" : "بانتظار المراجعة"}
                    </Badge>
                    {item.scorePercentage !== null ? (
                      <Badge tone={item.scorePercentage >= 75 ? "success" : item.scorePercentage >= 60 ? "warning" : "danger"}>
                        {item.scorePercentage}%
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {item.branchName} - {item.positionName}
                  </p>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    أرسل في {item.submittedAt ?? "-"} - {item.riskLevel ?? "بدون تصنيف"}
                  </p>
                </div>
                <Link
                  href={`/admin/evaluations/${item.evaluationId}`}
                  className="rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-sm font-bold hover:bg-[var(--muted)]"
                >
                  عرض إجابات الموظف
                </Link>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-bold text-[var(--primary)]">
                  {item.existingReview ? "تعديل مراجعة المدير" : "إضافة مراجعة المدير"}
                </summary>
                <div className="mt-4">
                  <ReviewForm item={item} />
                </div>
              </details>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
