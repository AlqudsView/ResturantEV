import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  BookOpenCheck,
  ChefHat,
  ClipboardCheck,
  LineChart,
  ShieldCheck,
  Sparkles,
  Store,
  UsersRound
} from "lucide-react";
import { GhmasLogo } from "@/components/brand/ghmas-logo";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const pillars = [
  {
    icon: BookOpenCheck,
    title: "معايير من أرض الواقع",
    body: "كل سؤال مرتبط بوصف وظيفي أو إجراء تشغيل أو مرجع سلامة وجودة واضح."
  },
  {
    icon: UsersRound,
    title: "تجربة بسيطة للفريق",
    body: "الموظف يشاهد تقييماته فقط، ويجيب بخطوات مباشرة تناسب ضغط يوم العمل."
  },
  {
    icon: LineChart,
    title: "قرار أسرع للإدارة",
    body: "لوحات واضحة تكشف قوة الفروع والمناصب وتحدد أين يحتاج الفريق إلى متابعة."
  }
];

const roles = [
  { label: "المطبخ والتحضير", value: 91, icon: ChefHat },
  { label: "الصالة والخدمة", value: 84, icon: UsersRound },
  { label: "الكاشير والطلبات", value: 78, icon: Store }
];

export default function LandingPage() {
  return (
    <main className="overflow-hidden">
      <section className="brand-grid relative min-h-screen overflow-hidden bg-[var(--primary-deep)] text-white">
        <div className="absolute -left-48 top-20 h-[34rem] w-[34rem] rounded-full border border-white/8" />
        <div className="absolute -right-36 -top-36 h-[30rem] w-[30rem] rounded-full bg-[var(--primary)]/45 blur-3xl" />
        <nav className="container-shell relative z-20 flex items-center justify-between py-5">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/8">
              <GhmasLogo priority className="w-11" />
            </span>
            <span>
              <span className="block font-display text-xl font-black">غماس بلدي</span>
              <span className="block text-[10px] font-bold tracking-[0.18em] text-white/50">
                نبض الفريق
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/employee/login"
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "hidden text-white hover:bg-white/10 hover:text-white sm:inline-flex"
              })}
            >
              دخول الموظف
            </Link>
            <Link
              href="/login"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "border-white/20 bg-white/10 text-white hover:bg-white hover:text-[var(--primary-deep)]"
              })}
            >
              دخول الإدارة
            </Link>
          </div>
        </nav>

        <div className="container-shell relative z-10 grid min-h-[calc(100vh-94px)] items-center gap-10 py-12 lg:grid-cols-[0.93fr_1.07fr] lg:py-16">
          <div className="max-w-2xl">
            <Badge className="border-white/15 bg-white/10 text-white">
              <Sparkles className="ml-1 h-3.5 w-3.5 text-[var(--accent)]" />
              منصة تطوير أداء فريق غماس بلدي
            </Badge>
            <h1 className="mt-7 text-5xl font-black leading-[1.12] sm:text-6xl lg:text-7xl">
              الطعم الأصيل يبدأ{" "}
              <span className="mt-2 block text-[#e4b85e]">من فريق متقن.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-9 text-white/70">
              منظومة داخلية تساعد إدارة غماس بلدي على قياس جاهزية الفريق، متابعة جودة التشغيل،
              وتحويل كل تقييم إلى خطوة واضحة نحو خدمة أفضل.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className={buttonVariants({ size: "lg" })}>
                افتح لوحة الإدارة
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link
                href="/employee/login"
                className={buttonVariants({
                  variant: "secondary",
                  size: "lg",
                  className: "border-white/20 bg-white/8 text-white hover:bg-white hover:text-[var(--primary-deep)]"
                })}
              >
                بوابة الموظف
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm font-bold text-white/60">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#e4b85e]" />
                بيانات داخلية محمية
              </span>
              <span className="flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-[#e4b85e]" />
                أسئلة مرجعية
              </span>
              <span className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#e4b85e]" />
                تقارير قابلة للتنفيذ
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-2xl">
            <div className="absolute -top-20 left-1/2 z-0 w-52 -translate-x-1/2 opacity-20 lg:-top-28 lg:w-64">
              <GhmasLogo priority />
            </div>
            <Card className="relative z-10 overflow-hidden border-white/20 bg-[#fffaf4] text-[var(--foreground)] shadow-[0_36px_90px_rgba(24,6,5,0.38)]">
              <div className="h-2 bg-gradient-to-l from-[var(--primary)] via-[#c24c4c] to-[var(--accent)]" />
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <span className="page-kicker">نظرة تشغيلية</span>
                  <CardTitle className="mt-2 text-2xl">نبض فريق غماس اليوم</CardTitle>
                </div>
                <Badge tone="success">التشغيل مستقر</Badge>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-3 gap-3">
                  {[
                    ["اكتمال التقييم", "86%"],
                    ["متوسط الجاهزية", "83%"],
                    ["فرص المتابعة", "4"]
                  ].map(([label, value], index) => (
                    <div key={label} className="surface-inset p-3 sm:p-4">
                      <span className="text-[10px] font-bold text-[var(--muted-foreground)] sm:text-xs">
                        {label}
                      </span>
                      <p className={`mt-2 text-2xl font-black ${index === 2 ? "text-[var(--warning)]" : "text-[var(--primary)]"}`}>
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="space-y-4">
                  {roles.map((role) => (
                    <div key={role.label} className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                        <role.icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="mb-2 flex items-center justify-between text-sm font-bold">
                          <span>{role.label}</span>
                          <span>{role.value}%</span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-[var(--muted)]">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-[var(--primary)] to-[#c95b56]"
                            style={{ width: `${role.value}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl bg-[var(--coffee)] p-4 text-white">
                  <p className="text-xs font-bold text-[#e4b85e]">ملاحظة الإدارة</p>
                  <p className="mt-2 text-sm leading-7 text-white/75">
                    أداء المطبخ قوي هذا الأسبوع. الأولوية القادمة هي سرعة تسليم الطلبات في فترة الذروة.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="container-shell py-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="page-kicker justify-center">تشغيل بمعايير غماس</span>
          <h2 className="mt-3 text-4xl font-black sm:text-5xl">
            كل إجابة تقرّبنا من تجربة أطيب.
          </h2>
          <p className="mt-4 leading-8 text-[var(--muted-foreground)]">
            المنصة مصممة لطبيعة المطعم: سريعة للموظف، واضحة للمدير، ومبنية على معايير يمكن الرجوع إليها.
          </p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {pillars.map((pillar, index) => (
            <Card key={pillar.title} className="relative overflow-hidden">
              <span className="absolute left-5 top-4 text-5xl font-black text-[var(--primary)]/5">
                0{index + 1}
              </span>
              <CardHeader>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-white shadow-lg">
                  <pillar.icon className="h-5 w-5" />
                </span>
                <CardTitle className="pt-3">{pillar.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="leading-8 text-[var(--muted-foreground)]">{pillar.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-[var(--border)] bg-[var(--paper)] py-16">
        <div className="container-shell grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div>
            <span className="page-kicker">جاهزون للوردية القادمة</span>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">
              ادخل إلى نبض الفريق وابدأ المتابعة.
            </h2>
            <p className="mt-3 max-w-2xl leading-8 text-[var(--muted-foreground)]">
              مكان واحد لمتابعة الفروع، الموظفين، التقييمات، والملاحظات التشغيلية في غماس بلدي.
            </p>
          </div>
          <Link href="/login" className={buttonVariants({ size: "lg" })}>
            دخول الإدارة
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="bg-[var(--coffee)] py-8 text-white">
        <div className="container-shell flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-right">
          <div className="flex items-center gap-3">
            <GhmasLogo className="w-12" />
            <div>
              <p className="font-display text-lg font-black">غماس بلدي</p>
              <p className="text-xs text-white/50">صواني وكباب</p>
            </div>
          </div>
          <p className="text-xs leading-6 text-white/45">
            منصة داخلية لتطوير الفريق والمحافظة على جودة التشغيل.
          </p>
        </div>
      </footer>
    </main>
  );
}
