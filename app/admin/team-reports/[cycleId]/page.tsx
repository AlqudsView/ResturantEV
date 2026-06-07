import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getTeamReport } from "@/lib/data/admin";
import { completionCopy } from "@/lib/reports/team-report";
import { formatPercent } from "@/lib/utils";

export default async function TeamReportPage({
  params
}: {
  params: Promise<{ cycleId: string }>;
}) {
  const { cycleId } = await params;
  const profile = await requireAdminProfile();
  const report = await getTeamReport(profile, cycleId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-black">تقرير الفريق</h2>
          <p className="mt-2 text-[var(--muted-foreground)]">
            التقرير النهائي يفتح بعد اكتمال الفريق المطلوب.
          </p>
        </div>
        <Badge tone={report.status === "final" ? "success" : "warning"}>
          {report.status === "final" ? "نهائي" : "غير مكتمل"}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">نسبة الاكتمال</p>
            <p className="mt-2 text-3xl font-black">
              {formatPercent(report.completionPercentage)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">الإرسالات</p>
            <p className="mt-2 text-3xl font-black">
              {report.submittedCount} / {report.requiredCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">قوة الفريق</p>
            <p className="mt-2 text-3xl font-black">
              {report.overallScore === null ? "غير جاهز" : formatPercent(report.overallScore)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{completionCopy(report)}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {report.status === "final" ? (
            <>
              <p className="leading-7">
                حالة الفريق: <span className="font-black">{report.teamStatus}</span>
              </p>
              <p className="leading-7 text-[var(--muted-foreground)]">
                {report.recommendedTrainingPlan ?? "لا توجد خطة تدريب مخزنة بعد."}
              </p>
              <p className="leading-7 text-[var(--muted-foreground)]">
                {report.operationalImprovementPlan ?? "لا توجد خطة تشغيل مخزنة بعد."}
              </p>
            </>
          ) : (
            <p className="leading-7 text-[var(--muted-foreground)]">
              يمكن للإدارة متابعة نتائج الأفراد الآن، لكن ملخص الفريق النهائي يبقى مقفلاً حتى اكتمال التقييمات المطلوبة.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
