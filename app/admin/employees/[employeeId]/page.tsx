import Link from "next/link";
import { ArrowRight, ClipboardCheck, FileText } from "lucide-react";
import { ConfirmActionButton } from "@/components/admin/ConfirmActionButton";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getEmployeeProfileForAdmin } from "@/lib/data/admin";
import {
  activateEmployeeAction,
  deactivateEmployeeAction,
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
  const employee = await getEmployeeProfileForAdmin(profile, employeeId);
  const showAssignmentForm = query.assign === "1" && employee.active;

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
