import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteCycleAction } from "@/lib/actions/admin-crud";
import { requireAdminProfile } from "@/lib/auth/session";
import {
  getBranchesForAdmin,
  getCyclesForAdmin,
  getPositionsForAdmin
} from "@/lib/data/admin";
import { CycleForm } from "./CycleForm";

const cycleTone = {
  draft: "muted",
  active: "success",
  closed: "warning",
  archived: "muted"
} as const;

export default async function EvaluationCyclesPage() {
  const profile = await requireAdminProfile();
  const [cycles, branches, positions] = await Promise.all([
    getCyclesForAdmin(profile),
    getBranchesForAdmin(profile),
    getPositionsForAdmin(profile)
  ]);
  const activeBranches = branches.filter((branch) => branch.active);
  const activePositions = positions.filter((position) => position.active);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">دورات التقييم</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          افتح دورات تقييم نشطة، ثم عيّن الموظفين عليها من صفحة الموظفين.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>إضافة دورة</CardTitle>
        </CardHeader>
        <CardContent>
          <CycleForm branches={activeBranches} positions={activePositions} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>الدورات المحفوظة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {cycles.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد دورات بعد. أنشئ دورة نشطة قبل إضافة الموظفين للتقييم.
            </p>
          ) : null}
          {cycles.map((cycle) => (
            <div key={cycle.id} className="rounded-2xl border border-[var(--border)] bg-white p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black">{cycle.name}</h3>
                    <Badge tone={cycleTone[cycle.status as keyof typeof cycleTone] ?? "muted"}>
                      {cycle.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {cycle.startDate ?? "-"} إلى {cycle.endDate ?? "-"}
                  </p>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {cycle.branchName ?? "كل الفروع"} - {cycle.positionName ?? "كل المناصب"}
                  </p>
                </div>
                <ConfirmActionButton
                  id={cycle.id}
                  action={deleteCycleAction}
                  message="هل تريد حذف الدورة؟ إذا كانت مستخدمة سيتم إغلاقها فقط."
                />
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-bold text-[var(--primary)]">
                  تعديل الدورة
                </summary>
                <div className="mt-4">
                  <CycleForm cycle={cycle} branches={activeBranches} positions={activePositions} />
                </div>
              </details>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
