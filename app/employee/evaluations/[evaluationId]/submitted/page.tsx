import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { GhmasLogo } from "@/components/brand/ghmas-logo";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireEmployeeProfile } from "@/lib/auth/session";
import { getEmployeeCoachingProfile } from "@/lib/data/employee";
import { blendLabel, discTypeInfo, isDiscType } from "@/lib/scoring/disc";

export default async function SubmittedPage({
  params
}: {
  params: Promise<{ evaluationId: string }>;
}) {
  const { evaluationId } = await params;
  await requireEmployeeProfile();
  const coaching = await getEmployeeCoachingProfile(evaluationId);

  const primary = coaching && isDiscType(coaching.primaryType) ? coaching.primaryType : null;
  const secondary =
    coaching && isDiscType(coaching.secondaryType) ? coaching.secondaryType : null;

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
            تم إرسال تقييمك بنجاح. شكراً على صراحتك — ما في إجابة صح أو غلط، الهدف نفهم
            أسلوبك ونوفّر لك الدعم المناسب.
          </p>

          {primary && secondary ? (
            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--paper)] p-4 text-right">
              <div>
                <p className="text-xs font-black text-[var(--muted-foreground)]">نمطك الشخصي</p>
                <p className="text-lg font-black text-[var(--primary)]">
                  {blendLabel(primary, secondary)}
                </p>
              </div>
              <div>
                <p className="text-xs font-black text-[var(--muted-foreground)]">نقطة قوتك</p>
                <p className="leading-7">{discTypeInfo[primary].strengthAr}</p>
              </div>
              <div>
                <p className="text-xs font-black text-[var(--muted-foreground)]">مجال للتطوير</p>
                <p className="leading-7">{discTypeInfo[primary].blindSpotAr}</p>
                <p className="mt-1 text-sm leading-7 text-[var(--muted-foreground)]">
                  {discTypeInfo[primary].coachingAr}
                </p>
              </div>
              {!coaching?.reliable ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                  في بعض الإجابات بحاجة لمراجعة بسيطة مع مديرك.
                </p>
              ) : null}
              <p className="text-xs leading-6 text-[var(--muted-foreground)]">
                هاي لمحة للتطوير الشخصي. التفاصيل الكاملة بتروح لمديرك للمتابعة.
              </p>
            </div>
          ) : (
            <p className="font-bold text-[var(--primary)]">
              النتيجة بتروح لمديرك للمتابعة والتطوير، وما بتظهر بالأرقام هون.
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
