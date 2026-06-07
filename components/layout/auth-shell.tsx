import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { GhmasLogo } from "@/components/brand/ghmas-logo";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function AuthShell({
  eyebrow,
  title,
  description,
  children
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[var(--paper)] lg:grid lg:grid-cols-[minmax(0,0.92fr)_minmax(460px,0.58fr)]">
      <section className="relative flex items-center px-4 py-8 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-lg">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-[var(--muted-foreground)] transition hover:text-[var(--primary)]"
          >
            <ArrowLeft className="h-4 w-4 rotate-180" />
            العودة إلى الرئيسية
          </Link>
          <Card className="border-white/80 shadow-[var(--shadow-lifted)]">
            <CardHeader className="p-6 pb-4 sm:p-8 sm:pb-4">
              <span className="page-kicker">{eyebrow}</span>
              <h1 className="font-display mt-3 text-3xl font-black leading-tight sm:text-4xl">
                {title}
              </h1>
              <p className="max-w-md text-sm leading-7 text-[var(--muted-foreground)]">
                {description}
              </p>
            </CardHeader>
            <CardContent className="p-6 pt-2 sm:p-8 sm:pt-2">{children}</CardContent>
          </Card>
        </div>
      </section>

      <aside className="brand-grid relative hidden min-h-screen overflow-hidden bg-[var(--primary)] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-40 -right-24 h-[34rem] w-[34rem] rounded-full border border-white/10" />
        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold backdrop-blur">
            <ShieldCheck className="h-4 w-4" />
            بيئة تشغيل داخلية وآمنة
          </span>
        </div>
        <div className="brand-ring relative z-10 mx-auto flex aspect-square w-full max-w-md items-center justify-center">
          <GhmasLogo priority className="max-h-[31rem] max-w-[23rem] drop-shadow-2xl" />
        </div>
        <div className="relative z-10 max-w-md">
          <p className="font-display text-3xl font-black leading-tight">
            من قلب مطبخ غماس بلدي،
            <br />
            نصنع فريقاً أقوى كل يوم.
          </p>
          <p className="mt-4 text-sm leading-7 text-white/75">
            متابعة واضحة، تقييمات عادلة، وقرارات تشغيلية تحافظ على طعم غماس وجودة الضيافة.
          </p>
        </div>
      </aside>
    </main>
  );
}
