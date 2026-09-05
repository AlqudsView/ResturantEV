import Link from "next/link";
import type { Route } from "next";
import { ClipboardPlus, Eye } from "lucide-react";
import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { PermanentDeleteButton } from "@/components/admin/PermanentDeleteButton";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  activateEmployeeAction,
  deactivateEmployeeAction,
  permanentlyDeleteEmployeeAction
} from "@/lib/actions/employees";
import { requireAdminProfile } from "@/lib/auth/session";
import {
  getEmployeeSetupOptions,
  getEmployeesForAdmin
} from "@/lib/data/admin";
import { EmployeeCreateForm } from "./EmployeeCreateForm";

export default async function EmployeesPage({
  searchParams
}: {
  searchParams: Promise<{ deleted?: string; authCleanup?: string }>;
}) {
  const query = await searchParams;
  const profile = await requireAdminProfile();
  const canPermanentlyDelete = ["platform_owner", "org_owner", "admin"].includes(
    profile.role
  );
  const [options, employees] = await Promise.all([
    getEmployeeSetupOptions(profile),
    getEmployeesForAdmin(profile)
  ]);

  const missingSetup = [
    {
      missing: options.branches.length === 0,
      label: "أضف فرعا",
      href: "/admin/branches" as Route
    },
    {
      missing: options.positions.length === 0,
      label: "أضف منصبا",
      href: "/admin/positions" as Route
    }
  ].filter((item) => item.missing);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">الموظفون</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          أنشئ حساب الموظف واربطه بفرع ومنصب. تعيين التقييم يتم كإجراء منفصل من ملف الموظف.
        </p>
      </div>

      {query.deleted === "1" ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
          تم حذف الموظف وبيانات تقييمه نهائيا.
          {query.authCleanup === "failed"
            ? " تعذر حذف مستخدم المصادقة آليا، لكن تم إلغاء ملفه وصلاحياته داخل النظام."
            : ""}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>إضافة موظف</CardTitle>
          <p className="text-sm leading-6 text-[var(--muted-foreground)]">
            إنشاء الموظف لا ينشئ تقييما تلقائيا. بعد الإنشاء يمكنك تعيين تقييم واحد أو أكثر حسب الحاجة.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {missingSetup.length > 0 ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-3 py-3 text-sm font-semibold text-amber-800">
              <span>أكمل الإعدادات قبل إضافة موظف:</span>
              {missingSetup.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg bg-white px-3 py-1.5 text-amber-900 underline-offset-4 hover:underline"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          ) : null}
          <EmployeeCreateForm options={options} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>قائمة الموظفين</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-separate border-spacing-y-2 text-sm">
            <thead className="text-right text-[var(--muted-foreground)]">
              <tr>
                <th className="px-3 py-2">الموظف</th>
                <th className="px-3 py-2">البريد</th>
                <th className="px-3 py-2">الفرع</th>
                <th className="px-3 py-2">المنصب</th>
                <th className="px-3 py-2">الحالة</th>
                <th className="px-3 py-2">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.id} className="bg-white">
                  <td className="rounded-r-xl border-y border-r border-[var(--border)] px-3 py-3 font-bold">
                    {employee.fullName}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {employee.email ?? "غير محدد"}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {employee.branchName}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {employee.positionName}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    <Badge tone={employee.active ? "success" : "muted"}>
                      {employee.active ? "نشط" : "معطل"}
                    </Badge>
                  </td>
                  <td className="rounded-l-xl border-y border-l border-[var(--border)] px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/employees/${employee.id}` as Route}
                        className={buttonVariants({ variant: "secondary", size: "sm" })}
                      >
                        <Eye className="h-4 w-4" />
                        الملف
                      </Link>
                      {employee.active ? (
                        <Link
                          href={`/admin/employees/${employee.id}?assign=1` as Route}
                          className={buttonVariants({ size: "sm" })}
                        >
                          <ClipboardPlus className="h-4 w-4" />
                          تعيين تقييم
                        </Link>
                      ) : null}
                      {employee.active ? (
                        <ConfirmActionButton
                          id={employee.id}
                          action={deactivateEmployeeAction}
                          message="هل تريد تعطيل هذا الموظف؟"
                          label="تعطيل"
                        />
                      ) : (
                        <ConfirmActionButton
                          id={employee.id}
                          action={activateEmployeeAction}
                          message="هل تريد تنشيط حساب هذا الموظف؟"
                          label="تنشيط"
                          variant="default"
                          icon="power"
                        />
                      )}
                      {canPermanentlyDelete ? (
                        <PermanentDeleteButton
                          id={employee.id}
                          action={permanentlyDeleteEmployeeAction}
                          confirmationValue={employee.fullName}
                          description="سيتم حذف الموظف وحساب دخوله وجميع تعيينات التقييم والإجابات والنتائج المرتبطة به."
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {employees.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">
              لا يوجد موظفون بعد.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
