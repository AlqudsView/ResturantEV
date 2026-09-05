import Link from "next/link";
import { ArrowRight, ClipboardCheck, FileText } from "lucide-react";
import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { PermanentDeleteButton } from "@/components/admin/PermanentDeleteButton";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getEmployeeDiscHistory, getEmployeeProfileForAdmin } from "@/lib/data/admin";
import { DISC_TYPES, blendLabel, discTypeInfo, isDiscType } from "@/lib/scoring/disc";
import {
  activateEmployeeAction,
  deactivateEmployeeAction,
  permanentlyDeleteEmployeeAction,
  updateEvaluationAssignmentStatusAction
} from "@/lib/actions/employees";
import { formatDate, formatPercent } from "@/lib/utils";
import { EvaluationAssignmentDialog } from "../EvaluationAssignmentDialog";

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    pending: "بانتظار البدء",
    in_progress: "قيد الإجابة",
    submitted: "مرسل",
    reviewed: "تمت المراجعة",
    closed: "مغلق",
    cancelled: "ملغى",
    assigned: "بانتظار البدء",
    reopened: "معاد فتحه"
  };

  return labels[status] ?? status;
}

function evaluatorLabel(type: string) {
  const labels: Record<string, string> = {
    self: "تقييم ذاتي",
    manager: "تقييم مدير",
    admin: "تقييم إدارة"
  };

  return labels[type] ?? type;
}

function statusTone(status: string): "success" | "warning" | "danger" {
  if (status === "submitted" || status === "reviewed" || status === "closed") return "success";
  if (status === "cancelled") return "danger";
  return "warning";
}

export default async function AdminEmployeeProfilePage({
  params,
  searchParams
}: {
  params: Promise<{ employeeId: string }>;
  searchParams: Promise<{ assign?: string }>;
}) {
  const [{ employeeId }, query] = await Promise.all([params, searchParams]);
  const profile = await requireAdminProfile();
  const [employee, discHistory] = await Promise.all([
    getEmployeeProfileForAdmin(profile, employeeId),
    getEmployeeDiscHistory(profile, employeeId)
  ]);
  const firstDisc = discHistory[0];
  const lastDisc = discHistory[discHistory.length - 1];
  const showAssignmentForm = query.assign === "1" && employee.active;
  const canPermanentlyDelete = ["platform_owner", "org_owner", "admin"].includes(
    profile.role
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <Link href="/admin/employees" className="inline-flex items-center gap-2 text-sm font-bold text-[var(--muted-foreground)]">
            <ArrowRight className="h-4 w-4" />
            الموظفون
          </Link>
          <h2 className="text-3xl font-black">{employee.fullName}</h2>
          <p className="text-[var(--muted-foreground)]">
            {employee.branchName} - {employee.positionName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {employee.active && !showAssignmentForm ? (
            <EvaluationAssignmentDialog
              employeeId={employee.id}
              options={employee.assignmentOptions}
            />
          ) : null}
          {employee.active ? (
            <Link
              href={`/admin/employees/${employee.id}/rate`}
              className={buttonVariants({ variant: "secondary" })}
            >
              تقييم المدير (DISC)
            </Link>
          ) : null}
          {employee.active ? (
            <ConfirmActionButton
              id={employee.id}
              action={deactivateEmployeeAction}
              message="هل تريد تعطيل حساب هذا الموظف؟"
              label="تعطيل الحساب"
            />
          ) : (
            <ConfirmActionButton
              id={employee.id}
              action={activateEmployeeAction}
              message="هل تريد تنشيط حساب هذا الموظف؟"
              label="تنشيط الحساب"
              variant="default"
              icon="power"
            />
          )}
          {canPermanentlyDelete ? (
            <PermanentDeleteButton
              id={employee.id}
              action={permanentlyDeleteEmployeeAction}
              confirmationValue={employee.fullName}
              description="سيتم حذف الموظف وحساب دخوله وجميع تقييماته وإجاباته ونتائجه نهائيا."
            />
          ) : null}
        </div>
      </div>

      {showAssignmentForm ? (
        <EvaluationAssignmentDialog
          employeeId={employee.id}
          options={employee.assignmentOptions}
          defaultOpen
        />
      ) : null}
      {query.assign === "1" && !employee.active ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
          لا يمكن تعيين تقييم لموظف معطل. نشط حساب الموظف أولا ثم عيّن التقييم.
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">البريد</p>
            <p className="mt-2 break-words font-black">{employee.email ?? "غير محدد"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">الهاتف</p>
            <p className="mt-2 text-xl font-black">{employee.phone ?? "غير محدد"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">آخر نتيجة</p>
            <p className="mt-2 text-xl font-black">
              {employee.latestScore === null ? "-" : formatPercent(employee.latestScore)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-[var(--muted-foreground)]">متوسط النتائج</p>
            <p className="mt-2 text-xl font-black">
              {employee.averageScore === null ? "-" : formatPercent(employee.averageScore)}
            </p>
          </CardContent>
        </Card>
      </div>

      {discHistory.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>تطوّر الشخصية (DISC)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {discHistory.length >= 2 &&
            isDiscType(firstDisc.primaryType) &&
            isDiscType(firstDisc.secondaryType) &&
            isDiscType(lastDisc.primaryType) &&
            isDiscType(lastDisc.secondaryType) ? (
              <p className="rounded-xl bg-[var(--primary-soft)]/40 px-3 py-2 text-sm font-bold">
                التطوّر: من {blendLabel(firstDisc.primaryType, firstDisc.secondaryType)} →{" "}
                {blendLabel(lastDisc.primaryType, lastDisc.secondaryType)}
              </p>
            ) : null}
            {discHistory.map((entry, index) => (
              <div
                key={entry.assignmentId}
                className="rounded-2xl border border-[var(--border)] bg-white p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="muted">#{index + 1}</Badge>
                  <span className="text-sm font-bold text-[var(--muted-foreground)]">
                    {entry.submittedAt ? formatDate(entry.submittedAt) : "-"}
                  </span>
                  {isDiscType(entry.primaryType) && isDiscType(entry.secondaryType) ? (
                    <Badge tone="default">
                      {blendLabel(entry.primaryType, entry.secondaryType)}
                    </Badge>
                  ) : null}
                  {!entry.reliable ? <Badge tone="warning">بحاجة تأكيد</Badge> : null}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-[var(--muted-foreground)]">
                  {DISC_TYPES.map((type) => (
                    <span key={type}>
                      {discTypeInfo[type].labelAr}: {Math.round(entry.scores[type])}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>سجل التقييمات</CardTitle>
            <Badge tone={employee.active ? "success" : "muted"}>
              {employee.active ? "نشط" : "غير نشط"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-separate border-spacing-y-2 text-sm">
            <thead className="text-right text-[var(--muted-foreground)]">
              <tr>
                <th className="px-3 py-2">التقييم</th>
                <th className="px-3 py-2">النوع</th>
                <th className="px-3 py-2">تاريخ التعيين</th>
                <th className="px-3 py-2">الاستحقاق</th>
                <th className="px-3 py-2">الحالة</th>
                <th className="px-3 py-2">الإرسال</th>
                <th className="px-3 py-2">النتيجة</th>
                <th className="px-3 py-2">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {employee.history.map((item) => (
                <tr key={item.id} className="bg-white">
                  <td className="rounded-r-xl border-y border-r border-[var(--border)] px-3 py-3 font-bold">
                    {item.title}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {evaluatorLabel(item.evaluatorType)}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {formatDate(item.assignedAt)}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {formatDate(item.dueAt)}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    <Badge tone={statusTone(item.status)}>{statusLabel(item.status)}</Badge>
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {formatDate(item.submittedAt)}
                  </td>
                  <td className="border-y border-[var(--border)] px-3 py-3">
                    {item.score === null ? "-" : formatPercent(item.score)}
                  </td>
                  <td className="rounded-l-xl border-y border-l border-[var(--border)] px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      {item.submittedAt ? (
                        <Link
                          href={`/admin/evaluations/${item.id}`}
                          className={buttonVariants({ variant: "secondary", size: "sm" })}
                        >
                          <FileText className="h-4 w-4" />
                          عرض
                        </Link>
                      ) : null}
                      {item.status === "submitted" || item.status === "reviewed" ? (
                        <Link
                          href="/admin/reviews"
                          className={buttonVariants({ variant: "secondary", size: "sm" })}
                        >
                          <ClipboardCheck className="h-4 w-4" />
                          مراجعة
                        </Link>
                      ) : null}
                      {item.status === "pending" || item.status === "in_progress" ? (
                        <form action={updateEvaluationAssignmentStatusAction}>
                          <input type="hidden" name="assignmentId" value={item.id} />
                          <input type="hidden" name="employeeId" value={employee.id} />
                          <input type="hidden" name="status" value="cancelled" />
                          <button className={buttonVariants({ variant: "danger", size: "sm" })}>
                            إلغاء
                          </button>
                        </form>
                      ) : null}
                      {item.status === "reviewed" || item.status === "submitted" ? (
                        <form action={updateEvaluationAssignmentStatusAction}>
                          <input type="hidden" name="assignmentId" value={item.id} />
                          <input type="hidden" name="employeeId" value={employee.id} />
                          <input type="hidden" name="status" value="closed" />
                          <button className={buttonVariants({ variant: "secondary", size: "sm" })}>
                            إغلاق
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {employee.history.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">
              لا توجد تقييمات معينة لهذا الموظف بعد.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
