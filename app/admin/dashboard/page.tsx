import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpLeft,
  BadgeCheck,
  ShieldCheck,
  Sparkles,
  Store,
  UsersRound
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getAdminDashboard } from "@/lib/data/admin";
import { DISC_TYPES, discTypeInfo, isDiscType } from "@/lib/scoring/disc";

const barColor: Record<string, string> = {
  D: "#982828",
  I: "#c97a1a",
  S: "#3f7d4f",
  C: "#3a5da8"
};

export default async function AdminDashboardPage() {
  const profile = await requireAdminProfile();
  const dashboard = await getAdminDashboard(profile);
  const maxTypeCount = Math.max(1, ...DISC_TYPES.map((type) => dashboard.typeCounts[type]));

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
      label: "بروفايلات DISC",
      value: dashboard.totalProfiles,
      note: "تقييم شخصية مكتمل",
      icon: Sparkles,
      tone: "bg-violet-50 text-violet-800"
    },
    {
      label: "ملاءمة عالية للمنصب",
      value: dashboard.fitCounts.high,
      note: "موظف ضمن نمط دوره",
      icon: BadgeCheck,
      tone: "bg-emerald-50 text-emerald-800"
    },
    {
      label: "بحاجة تأكيد",
      value: dashboard.needsConfirmation,
      note: "إجابات غير متسقة",
      icon: AlertTriangle,
      tone: "bg-rose-50 text-rose-800"
    }
  ];

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-[2rem] bg-[var(--coffee)] px-6 py-7 text-white shadow-[var(--shadow-lifted)] sm:px-8">
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <Badge className="border-white/10 bg-white/8 text-white">غرفة عمليات غماس</Badge>
            <h2 className="mt-4 text-3xl font-black sm:text-4xl">شخصية الفريق اليوم</h2>
            <p className="mt-3 max-w-2xl leading-8 text-white/60">
              خريطة أنماط DISC للفريق ومدى ملاءمة كل موظف لمنصبه — أداة تطوير وكوتشينج،
              مش قياس أداء.
            </p>
          </div>
          <Badge className="w-fit border-emerald-400/20 bg-emerald-400/10 text-emerald-100">
            <ShieldCheck className="ml-1 h-3.5 w-3.5" />
            نتائج الموظفين محمية
          </Badge>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map((metric) => (
          <Card key={metric.label} className="overflow-hidden">
            <CardContent className="relative flex items-start justify-between gap-4 pt-6">
              <div>
                <p className="text-sm font-bold text-[var(--muted-foreground)]">{metric.label}</p>
                <p className="mt-3 text-4xl font-black text-[var(--foreground)]">{metric.value}</p>
                <p className="mt-2 text-xs text-[var(--muted-foreground)]">{metric.note}</p>
              </div>
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${metric.tone}`}
              >
                <metric.icon className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        ))}
      </section>

      {dashboard.totalProfiles === 0 ? (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-[var(--primary)]" />
            <p className="text-lg font-black">لا توجد تقييمات شخصية مكتملة بعد</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[var(--muted-foreground)]">
              عيّن تقييم DISC لموظف من صفحة الموظفين. بعد ما يعبّيه، رح تظهر هون خريطة
              أنماط الفريق وملاءمتهم للمناصب.
            </p>
          </CardContent>
        </Card>
      ) : (
        <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <Card>
            <CardHeader>
              <span className="page-kicker">توزيع الأنماط</span>
              <CardTitle className="mt-2">خريطة شخصية الفريق (DISC)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {DISC_TYPES.map((type) => (
                <div key={type} className="flex items-center gap-3">
                  <span className="w-32 shrink-0 text-sm font-black">{discTypeInfo[type].labelAr}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--muted)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(dashboard.typeCounts[type] / maxTypeCount) * 100}%`,
                        backgroundColor: barColor[type]
                      }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-left text-sm font-black">
                    {dashboard.typeCounts[type]}
                  </span>
                </div>
              ))}
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="surface-inset p-3">
                  <p className="text-xs text-[var(--muted-foreground)]">ملاءمة عالية</p>
                  <p className="mt-1 font-black text-emerald-700">{dashboard.fitCounts.high}</p>
                </div>
                <div className="surface-inset p-3">
                  <p className="text-xs text-[var(--muted-foreground)]">ملاءمة جزئية</p>
                  <p className="mt-1 font-black text-amber-700">{dashboard.fitCounts.medium}</p>
                </div>
                <div className="surface-inset p-3">
                  <p className="text-xs text-[var(--muted-foreground)]">ملاءمة منخفضة</p>
                  <p className="mt-1 font-black text-rose-700">{dashboard.fitCounts.low}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <span className="page-kicker">آخر النشاطات</span>
                <CardTitle className="mt-2">أحدث بروفايلات DISC</CardTitle>
              </div>
              <Link
                href="/admin/profiles"
                className="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-xs font-bold hover:bg-[var(--muted)]"
              >
                كل البروفايلات
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {dashboard.latestProfiles.map((row) => (
                <Link
                  href="/admin/profiles"
                  key={row.assignmentId}
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--paper)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--primary)]/30 hover:shadow-md"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] font-black text-[var(--primary)]">
                      {row.employeeName.trim().charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-black">{row.employeeName}</p>
                      <p className="truncate text-sm text-[var(--muted-foreground)]">
                        {row.positionName} · {row.branchName}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isDiscType(row.primaryType) && isDiscType(row.secondaryType) ? (
                      <Badge tone="default">
                        {row.primaryType}+{row.secondaryType}
                      </Badge>
                    ) : null}
                    {row.fitLabel ? (
                      <Badge
                        tone={
                          row.fitLevel === "high"
                            ? "success"
                            : row.fitLevel === "medium"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {row.fitLabel}
                      </Badge>
                    ) : null}
                    <ArrowUpLeft className="h-4 w-4 text-[var(--muted-foreground)] transition group-hover:text-[var(--primary)]" />
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
