import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteReferenceAction } from "@/lib/actions/admin-crud";
import { requireAdminProfile } from "@/lib/auth/session";
import { getPositionsForAdmin, getReferencesForAdmin } from "@/lib/data/admin";
import { ReferenceForm } from "./ReferenceForm";

export default async function ReferencesPage() {
  const profile = await requireAdminProfile();
  const [references, positions] = await Promise.all([
    getReferencesForAdmin(profile),
    getPositionsForAdmin(profile)
  ]);
  const activePositions = positions.filter((position) => position.active);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">مكتبة المراجع</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          كل سؤال يجب أن يرتبط بمعيار أو مرجع تشغيلي واضح.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>إضافة معيار</CardTitle>
        </CardHeader>
        <CardContent>
          <ReferenceForm positions={activePositions} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>المعايير المحفوظة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {references.length === 0 ? (
            <p className="rounded-xl bg-[var(--muted)] px-4 py-5 text-center text-sm font-semibold text-[var(--muted-foreground)]">
              لا توجد مراجع بعد. أضف معيارا قبل إنشاء الأسئلة.
            </p>
          ) : null}
          {references.map((reference) => (
            <div key={reference.id} className="rounded-2xl border border-[var(--border)] bg-white p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black">{reference.titleAr}</h3>
                    <Badge tone={reference.active ? "success" : "muted"}>
                      {reference.status === "active" ? "نشط" : "غير نشط"}
                    </Badge>
                    <Badge tone="default">{reference.category}</Badge>
                  </div>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {reference.description}
                  </p>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    الوزن {reference.defaultWeight} -{" "}
                    {reference.appliesToPositionName ?? "كل المناصب"}
                  </p>
                </div>
                <ConfirmActionButton
                  id={reference.id}
                  action={deleteReferenceAction}
                  message="هل تريد تعطيل أو حذف هذا المعيار؟"
                />
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-bold text-[var(--primary)]">
                  تعديل المعيار
                </summary>
                <div className="mt-4">
                  <ReferenceForm reference={reference} positions={activePositions} />
                </div>
              </details>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
