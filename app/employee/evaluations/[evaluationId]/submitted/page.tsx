import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { GhmasLogo } from "@/components/brand/ghmas-logo";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireEmployeeProfile } from "@/lib/auth/session";
import { getEmployeeEvaluationForClient } from "@/lib/data/employee";
import { formatPercent } from "@/lib/utils";

export default async function SubmittedPage({
  params
}: {
  params: Promise<{ evaluationId: string }>;
}) {
  const { evaluationId } = await params;
  const profile = await requireEmployeeProfile();
  const evaluation = await getEmployeeEvaluationForClient(profile, evaluationId);

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-xl place-items-center">
      <Card className="w-full overflow-hidden text-center shadow-[var(--shadow-lifted)]">
        <div className="h-2 bg-[var(--primary)]" />
        <CardHeader>
          <GhmasLogo className="mx-auto mb-1 max-h-28 w-24" />
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <CardTitle className="text-3xl">يعطيك العافية</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="leading-8 text-[var(--muted-foreground)]">
            تم إرسال تقييمك للإدارة. شكراً على وقتك.
          </p>
          {evaluation.canViewScore && evaluation.scorePercentage !== null ? (
            <p className="font-bold text-[var(--primary)]">
              نتيجتك: {formatPercent(evaluation.scorePercentage)}
              {evaluation.riskLevel ? ` - ${evaluation.riskLevel}` : ""}
            </p>
          ) : (
            <p className="font-bold text-[var(--primary)]">
              لن تظهر النتيجة أو التقرير في واجهة الموظف حسب إعدادات المؤسسة الحالية.
            </p>
          )}
          <Link href="/employee" className={buttonVariants({ variant: "secondary" })}>
            العودة للصفحة الرئيسية
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
