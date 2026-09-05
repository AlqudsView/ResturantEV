import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getPositionFitTargets } from "@/lib/data/admin";
import { FitTargetRow } from "./FitTargetRow";

export default async function FitTargetsPage() {
  const profile = await requireAdminProfile();
  const targets = await getPositionFitTargets(profile);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">ملاءمة المناصب (DISC)</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          عرّف النمط المثالي لكل منصب: الأساسي والثانوي، و«نمط الانتباه» (السمة المهمة
          للدور — لو طلعت منخفضة عند الموظف بتنرفع علامة تطوير). هاي القيم تتحكم بحساب
          «الملاءمة» بصفحة البروفايل واللوحة.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>النمط المثالي لكل منصب</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="hidden gap-2 px-3 text-xs font-black text-[var(--muted-foreground)] sm:grid sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
            <span>المنصب</span>
            <span>أساسي</span>
            <span>ثانوي</span>
            <span>انتباه (اختياري)</span>
            <span></span>
          </div>
          {targets.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد مناصب نشطة بعد.
            </p>
          ) : null}
          {targets.map((target) => (
            <FitTargetRow key={target.positionId} {...target} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
