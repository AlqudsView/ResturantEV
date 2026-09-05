import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getDiscProfiles } from "@/lib/data/admin";
import { DISC_TYPES, blendLabel, discTypeInfo, fitVerdict } from "@/lib/scoring/disc";
import { PrintButton } from "./PrintButton";

const WATCH_THRESHOLD = 40;

const barColor: Record<string, string> = {
  D: "#982828",
  I: "#c97a1a",
  S: "#3f7d4f",
  C: "#3a5da8"
};

export default async function ProfilesPage() {
  const profile = await requireAdminProfile();
  const profiles = await getDiscProfiles(profile);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-3xl font-black">بروفايل الشخصية (DISC)</h2>
          <p className="mt-2 text-[var(--muted-foreground)]">
            أنماط الموظفين، نقاط القوة, نقاط الانتباه، ومدى ملاءمتهم للمنصب. أداة تطوير
            وكوتشينج — مش قرار توظيف.
          </p>
        </div>
        <PrintButton />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>البروفايلات المكتملة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {profiles.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد تقييمات شخصية مكتملة بعد.
            </p>
          ) : null}

          {profiles.map((row) => {
            const fit =
              row.primaryType && row.secondaryType
                ? fitVerdict(
                    row.primaryType,
                    row.secondaryType,
                    row.idealPrimary,
                    row.idealSecondary
                  )
                : null;
            const primaryInfo = row.primaryType ? discTypeInfo[row.primaryType] : null;
            const watchLow =
              row.watchType && row.scores[row.watchType] < WATCH_THRESHOLD
                ? discTypeInfo[row.watchType]
                : null;

            return (
              <div
                key={row.assignmentId}
                className="rounded-2xl border border-[var(--border)] bg-white p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-black">{row.employeeName}</h3>
                      {row.primaryType && row.secondaryType ? (
                        <Badge tone="default">
                          {blendLabel(row.primaryType, row.secondaryType)}
                        </Badge>
                      ) : null}
                      {fit ? (
                        <Badge
                          tone={
                            fit.level === "high"
                              ? "success"
                              : fit.level === "medium"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {fit.labelAr}
                        </Badge>
                      ) : null}
                      {!row.reliable ? <Badge tone="warning">بحاجة تأكيد</Badge> : null}
                      {row.hasManager && row.agreement ? (
                        <Badge
                          tone={
                            row.agreement === "match"
                              ? "success"
                              : row.agreement === "partial"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {row.agreement === "match"
                            ? "متطابق مع المدير"
                            : row.agreement === "partial"
                              ? "تطابق جزئي مع المدير"
                              : "اختلاف مع المدير"}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-sm text-[var(--muted-foreground)]">
                      {row.branchName} - {row.positionName}
                    </p>
                  </div>
                </div>

                {row.hasManager ? (
                  <p className="mt-4 text-xs font-black text-[var(--muted-foreground)]">
                    التقييم الذاتي
                  </p>
                ) : null}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {DISC_TYPES.map((type) => (
                    <div key={type} className="flex items-center gap-3">
                      <span className="w-28 shrink-0 text-xs font-black text-[var(--muted-foreground)]">
                        {discTypeInfo[type].labelAr}
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--muted)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(0, Math.min(100, row.scores[type]))}%`,
                            backgroundColor: barColor[type]
                          }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-left text-xs font-black">
                        {Math.round(row.scores[type])}
                      </span>
                    </div>
                  ))}
                </div>

                {row.hasManager ? (
                  <>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <p className="text-xs font-black text-[var(--muted-foreground)]">
                        رأي المدير
                      </p>
                      {row.managerPrimary && row.managerSecondary ? (
                        <Badge tone="muted">
                          {blendLabel(row.managerPrimary, row.managerSecondary)}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {DISC_TYPES.map((type) => (
                        <div key={type} className="flex items-center gap-3">
                          <span className="w-28 shrink-0 text-xs font-black text-[var(--muted-foreground)]">
                            {discTypeInfo[type].labelAr}
                          </span>
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--muted)]">
                            <div
                              className="h-full rounded-full opacity-70"
                              style={{
                                width: `${Math.max(0, Math.min(100, row.managerScores[type]))}%`,
                                backgroundColor: barColor[type]
                              }}
                            />
                          </div>
                          <span className="w-10 shrink-0 text-left text-xs font-black">
                            {Math.round(row.managerScores[type])}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}

                {primaryInfo ? (
                  <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
                    <div className="rounded-xl bg-[var(--primary-soft)]/40 p-3">
                      <p className="font-black text-[var(--primary)]">نقطة قوة</p>
                      <p className="mt-1 leading-6">{primaryInfo.strengthAr}</p>
                    </div>
                    <div className="rounded-xl bg-[var(--muted)] p-3">
                      <p className="font-black">انتبه (blind-spot)</p>
                      <p className="mt-1 leading-6">{primaryInfo.blindSpotAr}</p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] p-3">
                      <p className="font-black">توصية كوتشينج</p>
                      <p className="mt-1 leading-6">{primaryInfo.coachingAr}</p>
                    </div>
                  </div>
                ) : null}

                {watchLow ? (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                    نقطة انتباه للمنصب: {watchLow.labelAr} منخفضة عند هذا الموظف، وهي مهمة
                    لهذا الدور.
                  </p>
                ) : null}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
