import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getReportsFoundation } from "@/lib/data/admin";

function ScoreList({
  title,
  items
}: {
  title: string;
  items: Array<{ name: string; average: number; count: number }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)]">لا توجد بيانات كافية بعد.</p>
        ) : null}
        {items.map((item) => (
          <div key={item.name} className="flex items-center justify-between rounded-xl bg-white px-3 py-3">
            <div>
              <p className="font-bold">{item.name}</p>
              <p className="text-xs text-[var(--muted-foreground)]">{item.count} إجابة</p>
            </div>
            <Badge tone={item.average >= 75 ? "success" : item.average >= 60 ? "warning" : "danger"}>
              {item.average}%
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default async function ReportsPage() {
  const profile = await requireAdminProfile();
  const report = await getReportsFoundation(profile);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">التقارير</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          قراءة تشغيلية مباشرة: ما اكتمل، أين القوة، وأين يحتاج الفريق إلى متابعة.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[var(--muted-foreground)]">الموظفون</p>
            <p className="mt-2 text-3xl font-black">{report.totals.employees}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[var(--muted-foreground)]">التقييمات المرسلة</p>
            <p className="mt-2 text-3xl font-black">{report.totals.submittedEvaluations}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[var(--muted-foreground)]">التقييمات الناقصة</p>
            <p className="mt-2 text-3xl font-black">{report.totals.missingEvaluations}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[var(--muted-foreground)]">متوسط الأداء</p>
            <p className="mt-2 text-3xl font-black">
              {report.totals.averageScore === null ? "-" : `${report.totals.averageScore}%`}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ScoreList title="متوسط الفروع" items={report.branchAverages} />
        <ScoreList title="متوسط المناصب" items={report.positionAverages} />
        <ScoreList title="أقوى المعايير" items={report.strongestCriteria} />
        <ScoreList title="أضعف المعايير" items={report.weakestCriteria} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>أفضل الموظفين</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.topPerformers.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">لا توجد نتائج 90% أو أكثر بعد.</p>
            ) : null}
            {report.topPerformers.map((employee) => (
              <div key={`${employee.name}-${employee.score}`} className="rounded-xl bg-white px-3 py-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{employee.name}</p>
                  <Badge tone="success">{employee.score}%</Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {employee.branch} - {employee.position}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>يحتاجون خطة تحسين</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.employeesNeedingImprovement.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">لا توجد نتائج تحت 60% بعد.</p>
            ) : null}
            {report.employeesNeedingImprovement.map((employee) => (
              <div key={`${employee.name}-${employee.score}`} className="rounded-xl bg-white px-3 py-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{employee.name}</p>
                  <Badge tone="danger">{employee.score}%</Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {employee.branch} - {employee.position}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>تقييمات ناقصة</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.missingEvaluations.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">لا توجد تقييمات ناقصة.</p>
            ) : null}
            {report.missingEvaluations.map((employee) => (
              <div key={`${employee.name}-${employee.status}`} className="rounded-xl bg-white px-3 py-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{employee.name}</p>
                  <Badge tone="warning">{employee.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {employee.branch} - {employee.position}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
