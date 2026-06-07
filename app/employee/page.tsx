import Link from "next/link";
import { CheckCircle2, ClipboardList, Clock3, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireEmployeeProfile } from "@/lib/auth/session";
import { getOrganizationContext } from "@/lib/data/organization";
import { getEmployeeHomeData } from "@/lib/data/employee";
import { formatDate, formatPercent } from "@/lib/utils";

function statusLabel(status: string, submittedAt: string | null) {
  if (submittedAt || status === "submitted" || status === "reviewed" || status === "closed") {
    return "تم الإرسال";
  }

  if (status === "in_progress") return "قيد الإجابة";
  return "جاهز للبدء";
}

export default async function EmployeeHomePage() {
  const profile = await requireEmployeeProfile();
  const [{ settings }, evaluations] = await Promise.all([
    getOrganizationContext(profile),
    getEmployeeHomeData(profile)
  ]);

  const completed = evaluations.filter((evaluation) => evaluation.submittedAt).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-[var(--primary)] px-6 py-8 text-white shadow-[var(--shadow-lifted)] sm:px-8">
        <div className="absolute -left-20 -top-24 h-64 w-64 rounded-full border border-white/12" />
        <div className="relative">
          <Badge className="border-white/15 bg-white/10 text-white">
            <Sparkles className="ml-1 h-3.5 w-3.5 text-[#f0c66b]" />
            يوم جديد في غماس
          </Badge>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">
            يعطيك العافية، {profile.full_name ?? "يا بطل"}
          </h1>
          <p className="mt-3 max-w-2xl leading-8 text-white/70">
            تقييمك يساعد الإدارة تفهم واقع الشغل وتطوّر الأدوات والتدريب. جاوب بوضوح ومن خبرتك اليومية.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm font-bold">
            <span className="rounded-full bg-white/10 px-4 py-2">
              {evaluations.length} تقييمات معيّنة
            </span>
            <span className="rounded-full bg-white/10 px-4 py-2">
              {completed} مكتملة
            </span>
          </div>
        </div>
      </section>

      <div className="flex items-end justify-between gap-3">
        <div>
          <span className="page-kicker">المهام الحالية</span>
          <h2 className="mt-2 text-2xl font-black sm:text-3xl">تقييماتك</h2>
        </div>
        <Badge tone="muted">{evaluations.length} إجمالي</Badge>
      </div>

      <div className="space-y-4">
        {evaluations.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
                <ClipboardList className="h-6 w-6" />
              </span>
              <h3 className="text-xl font-black">لا يوجد تقييم نشط حالياً</h3>
              <p className="max-w-md text-sm leading-7 text-[var(--muted-foreground)]">
                عندما تعيّن الإدارة تقييماً جديداً سيظهر هنا مباشرة.
              </p>
            </CardContent>
          </Card>
        ) : (
          evaluations.map((evaluation) => (
            <Card key={evaluation.id} className="overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lifted)]">
              <CardContent className="flex flex-col justify-between gap-5 pt-6 sm:flex-row sm:items-center">
                <div className="flex min-w-0 gap-4">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${evaluation.submittedAt ? "bg-emerald-50 text-emerald-700" : "bg-[var(--primary-soft)] text-[var(--primary)]"}`}>
                    {evaluation.submittedAt ? <CheckCircle2 className="h-5 w-5" /> : <ClipboardList className="h-5 w-5" />}
                  </span>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-black">{evaluation.title}</h3>
                      <Badge tone={evaluation.submittedAt ? "success" : "warning"}>
                        {statusLabel(evaluation.status, evaluation.submittedAt)}
                      </Badge>
                    </div>
                    <p className="text-sm font-bold text-[var(--muted-foreground)]">
                      {evaluation.branchName} · {evaluation.positionName}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                      <Clock3 className="h-3.5 w-3.5" />
                      الاستحقاق: {formatDate(evaluation.dueAt)}
                    </p>
                    {evaluation.canViewScore && evaluation.scorePercentage !== null ? (
                      <p className="text-sm font-black text-[var(--primary)]">
                        النتيجة: {formatPercent(evaluation.scorePercentage)}
                        {evaluation.riskLevel ? ` · ${evaluation.riskLevel}` : ""}
                      </p>
                    ) : null}
                  </div>
                </div>
                {evaluation.submittedAt ? (
                  <Link
                    href={`/employee/evaluations/${evaluation.id}/submitted`}
                    className={buttonVariants({ variant: "secondary" })}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    عرض التأكيد
                  </Link>
                ) : (
                  <Link href={`/employee/evaluations/${evaluation.id}`} className={buttonVariants()}>
                    ابدأ التقييم
                  </Link>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--paper)] p-4 text-sm leading-7 text-[var(--muted-foreground)]">
        {settings.showScoreToEmployee
          ? "قد تظهر نتيجتك بعد اعتماد الإدارة حسب إعدادات غماس بلدي."
          : "إجاباتك تصل إلى الإدارة فقط، ولا تظهر النتيجة في بوابة الموظف حسب الإعدادات الحالية."}
      </div>
    </div>
  );
}
