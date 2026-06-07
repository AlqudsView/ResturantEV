import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getAdminEvaluationResult } from "@/lib/data/admin";
import { formatDate, formatPercent } from "@/lib/utils";

const reviewStatusLabels: Record<string, string> = {
  pending: "بانتظار المراجعة",
  submitted: "تم الإرسال",
  reviewed: "تمت المراجعة",
  closed: "مغلق"
};

const referenceTypeLabels: Record<string, string> = {
  food_safety_sop: "إجراء سلامة الغذاء",
  role_operating_sop: "إجراء تشغيل المنصب",
  quality_standard: "معيار الجودة",
  service_standard: "معيار الخدمة",
  people_policy: "سياسة الموظفين"
};

const riskSignalLabels: Record<string, string> = {
  low: "منخفضة",
  medium: "متوسطة",
  high: "عالية",
  critical: "عالية جدًا"
};

function translatedLabel(labels: Record<string, string>, value: string) {
  return labels[value.toLowerCase()] ?? value;
}

export default async function AdminEvaluationResultPage({
  params
}: {
  params: Promise<{ evaluationId: string }>;
}) {
  const { evaluationId } = await params;
  const profile = await requireAdminProfile();
  const result = await getAdminEvaluationResult(profile, evaluationId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-black">نتيجة الموظف</h2>
          <p className="mt-2 text-[var(--muted-foreground)]">
            تظهر هذه البيانات للإدارة فقط ولا تصل لواجهة الموظف.
          </p>
        </div>
        <Badge tone="warning">
          {translatedLabel(reviewStatusLabels, result.reviewStatus)}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">الموظف</p>
            <p className="mt-2 text-xl font-black">{result.employeeName}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">المنصب</p>
            <p className="mt-2 text-xl font-black">{result.positionName}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">النتيجة</p>
            <p className="mt-2 text-xl font-black">
              {formatPercent(result.scorePercentage)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">الخطر</p>
            <p className="mt-2 text-xl font-black">{result.riskLevel ?? "غير محدد"}</p>
          </CardContent>
        </Card>
      </div>

      {result.adminNotes ? (
        <Card>
          <CardHeader>
            <CardTitle>النتيجة والتغذية الراجعة</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="leading-7">{result.adminNotes}</p>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>الإجابات والمراجع</CardTitle>
          <p className="text-sm text-[var(--muted-foreground)]">
            تاريخ الإرسال: {formatDate(result.submittedAt)}
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {result.answers.map((answer) => (
            <div
              key={answer.id}
              className="rounded-2xl border border-[var(--border)] bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{answer.questionText}</p>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    {answer.categoryName}
                  </p>
                </div>
                <Badge>{answer.score} / 5</Badge>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <p className="text-sm">
                  <span className="font-bold">المرجع: </span>
                  {answer.referenceTitle}
                </p>
                <p className="text-sm">
                  <span className="font-bold">نوع المرجع: </span>
                  {translatedLabel(referenceTypeLabels, answer.referenceType)}
                </p>
                <p className="text-sm">
                  <span className="font-bold">إشارة الخطر: </span>
                  {translatedLabel(riskSignalLabels, answer.riskSignalLow)}
                </p>
              </div>
              {answer.adminRecommendationLogic ? (
                <p className="mt-3 rounded-xl bg-[var(--muted)] px-3 py-2 text-sm">
                  <span className="font-bold">ملاحظة للإدارة: </span>
                  {answer.adminRecommendationLogic}
                </p>
              ) : null}
              {answer.note ? (
                <p className="mt-3 text-sm text-[var(--muted-foreground)]">
                  ملاحظة الموظف: {answer.note}
                </p>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
