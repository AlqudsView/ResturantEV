import Link from "next/link";
import {
  ArrowUpLeft,
  CalendarRange,
  CheckCircle2,
  ShieldCheck,
  Store,
  UsersRound
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getAdminDashboard } from "@/lib/data/admin";
import { formatDate, formatPercent } from "@/lib/utils";

export default async function AdminDashboardPage() {
  const profile = await requireAdminProfile();
  const dashboard = await getAdminDashboard(profile);

  const metrics = [
    {
      label: "فروع غماس",
      value: dashboard.branches,
      note: "ضمن منظومة التشغيل",
      icon: Store,
      tone: "bg-[var(--primary-soft)] text-[var(--primary)]"
    },
    {
      label: "أفراد الفريق",
      value: dashboard.employees,
      note: "موظف مسجل",
      icon: UsersRound,
      tone: "bg-amber-50 text-amber-800"
    },
    {
      label: "دورات نشطة",
      value: dashboard.activeCycles,
      note: "قيد المتابعة",
      icon: CalendarRange,
      tone: "bg-sky-50 text-sky-800"
    },
    {
      label: "اكتمال التقييم",
      value: formatPercent(dashboard.completionPercentage),
      note: "من التقييمات المطلوبة",
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-800"
    }
  ];

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-[2rem] bg-[var(--coffee)] px-6 py-7 text-white shadow-[var(--shadow-lifted)] sm:px-8">
        <div className="absolute -left-16 -top-20 h-64 w-64 rounded-full border border-white/8" />
        <div className="absolute -bottom-24 right-1/3 h-52 w-52 rounded-full bg-[var(--primary)]/25 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <Badge className="border-white/10 bg-white/8 text-white">
              غرفة عمليات غماس
            </Badge>
            <h2 className="mt-4 text-3xl font-black sm:text-4xl">نبض الفريق اليوم</h2>
            <p className="mt-3 max-w-2xl leading-8 text-white/60">
              متابعة سريعة لجاهزية الفروع، تقدم التقييمات، وآخر النتائج التي تحتاج قراراً من الإدارة.
            </p>
          </div>
          <Badge className="w-fit border-emerald-400/20 bg-emerald-400/10 text-emerald-100">
            <ShieldCheck className="ml-1 h-3.5 w-3.5" />
            نتائج الموظفين محمية
          </Badge>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label} className="overflow-hidden">
            <CardContent className="relative flex items-start justify-between gap-4 pt-6">
              <div>
                <p className="text-sm font-bold text-[var(--muted-foreground)]">{metric.label}</p>
                <p className="mt-3 text-4xl font-black text-[var(--foreground)]">{metric.value}</p>
                <p className="mt-2 text-xs text-[var(--muted-foreground)]">{metric.note}</p>
              </div>
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${metric.tone}`}>
                <metric.icon className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <span className="page-kicker">آخر النشاطات</span>
              <CardTitle className="mt-2">آخر التقييمات المرسلة</CardTitle>
            </div>
            <Badge tone="muted">{dashboard.latestSubmissions.length} نتائج</Badge>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {dashboard.latestSubmissions.length === 0 ? (
                <div className="surface-inset px-4 py-8 text-center">
                  <p className="text-sm text-[var(--muted-foreground)]">
                    لا توجد نتائج مرسلة بعد. ستظهر هنا فور إكمال أول تقييم.
                  </p>
                </div>
              ) : (
                dashboard.latestSubmissions.map((submission) => (
                  <Link
                    href={`/admin/evaluations/${submission.id}`}
                    key={submission.id}
                    className="group flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--paper)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--primary)]/30 hover:shadow-md"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] font-black text-[var(--primary)]">
                        {submission.employeeName.trim().charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-black">{submission.employeeName}</p>
                        <p className="truncate text-sm text-[var(--muted-foreground)]">
                          {submission.positionName} · {submission.branchName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge>{formatPercent(submission.scorePercentage)}</Badge>
                      <ArrowUpLeft className="h-4 w-4 text-[var(--muted-foreground)] transition group-hover:text-[var(--primary)]" />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader>
            <span className="page-kicker">جاهزية الدورة</span>
            <CardTitle className="mt-2">اكتمال تقرير الفريق</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
              <div
                className="flex h-40 w-40 shrink-0 items-center justify-center rounded-full p-4"
                style={{
                  background: `conic-gradient(var(--primary) ${dashboard.completionPercentage}%, var(--muted) 0)`
                }}
              >
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[var(--card)]">
                  <span className="text-3xl font-black">{formatPercent(dashboard.completionPercentage)}</span>
                  <span className="mt-1 text-xs font-bold text-[var(--muted-foreground)]">مكتمل</span>
                </div>
              </div>
              <div>
                <p className="leading-8 text-[var(--muted-foreground)]">
                  يكتمل التقرير النهائي بعد استلام جميع التقييمات المطلوبة، بينما تبقى نتائج الأفراد متاحة للإدارة فوراً.
                </p>
                <div className="mt-4 rounded-2xl bg-[var(--muted)]/60 px-4 py-3 text-xs font-bold text-[var(--muted-foreground)]">
                  آخر تحديث: {formatDate(new Date().toISOString())}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
