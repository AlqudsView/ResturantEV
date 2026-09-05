import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { PermanentDeleteButton } from "@/components/admin/PermanentDeleteButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  deactivateBranchAction,
  permanentlyDeleteBranchAction
} from "@/lib/actions/admin-crud";
import { requireAdminProfile } from "@/lib/auth/session";
import { getBranchesForAdmin } from "@/lib/data/admin";
import { BranchForm } from "./BranchForm";

export default async function BranchesPage() {
  const profile = await requireAdminProfile();
  const branches = await getBranchesForAdmin(profile);
  const canPermanentlyDelete = ["platform_owner", "org_owner", "admin"].includes(
    profile.role
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">الفروع</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          أنشئ فروع المطعم واربط كل فرع بمديره وبيانات التواصل الخاصة به.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>إضافة فرع</CardTitle>
        </CardHeader>
        <CardContent>
          <BranchForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>قائمة الفروع</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {branches.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد فروع بعد. أضف أول فرع قبل إنشاء الموظفين.
            </p>
          ) : null}
          {branches.map((branch) => (
            <div key={branch.id} className="rounded-2xl border border-[var(--border)] bg-white p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black">{branch.nameAr}</h3>
                    <Badge tone={branch.active ? "success" : "muted"}>
                      {branch.status === "active" ? "نشط" : "غير نشط"}
                    </Badge>
                  </div>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {branch.location ?? "لا يوجد موقع محدد"}
                  </p>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {branch.managerName ?? "بدون مدير محدد"}
                    {branch.phone ? ` - ${branch.phone}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  {branch.active ? (
                    <ConfirmActionButton
                      id={branch.id}
                      action={deactivateBranchAction}
                      message="هل تريد تعطيل هذا الفرع؟ ستبقى بياناته وسجلاته محفوظة."
                      label="تعطيل"
                      icon="power"
                    />
                  ) : null}
                  {canPermanentlyDelete ? (
                    <PermanentDeleteButton
                      id={branch.id}
                      action={permanentlyDeleteBranchAction}
                      confirmationValue={branch.nameAr}
                      description="سيتم حذف الفرع من قاعدة البيانات. إذا كان مرتبطا بموظفين أو تقييمات فسيتم منع الحذف."
                    />
                  ) : null}
                </div>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-bold text-[var(--primary)]">
                  تعديل بيانات الفرع
                </summary>
                <div className="mt-4">
                  <BranchForm branch={branch} />
                </div>
              </details>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
