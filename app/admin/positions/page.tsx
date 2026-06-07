import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deletePositionAction } from "@/lib/actions/admin-crud";
import { requireAdminProfile } from "@/lib/auth/session";
import { getPositionsForAdmin } from "@/lib/data/admin";
import { PositionForm } from "./PositionForm";

export default async function PositionsPage() {
  const profile = await requireAdminProfile();
  const positions = await getPositionsForAdmin(profile);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">المناصب</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          عرّف أدوار المطعم حتى ترتبط الأسئلة والتقييمات بالعمل الفعلي لكل موظف.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>إضافة منصب</CardTitle>
        </CardHeader>
        <CardContent>
          <PositionForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>قائمة المناصب</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {positions.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد مناصب بعد. أضف منصبا قبل بناء الأسئلة أو إضافة الموظفين.
            </p>
          ) : null}
          {positions.map((position) => (
            <div key={position.id} className="rounded-2xl border border-[var(--border)] bg-white p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black">{position.nameAr}</h3>
                    <Badge tone={position.active ? "success" : "muted"}>
                      {position.status === "active" ? "نشط" : "غير نشط"}
                    </Badge>
                  </div>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {position.department ?? "قسم عام"}
                  </p>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {position.description ?? "لا يوجد وصف بعد"}
                  </p>
                </div>
                <ConfirmActionButton
                  id={position.id}
                  action={deletePositionAction}
                  message="هل تريد تعطيل أو حذف هذا المنصب؟"
                />
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-bold text-[var(--primary)]">
                  تعديل بيانات المنصب
                </summary>
                <div className="mt-4">
                  <PositionForm position={position} />
                </div>
              </details>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
