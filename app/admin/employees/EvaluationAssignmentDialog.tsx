"use client";

import { useActionState, useEffect, useRef } from "react";
import { ClipboardPlus, X } from "lucide-react";
import { assignEvaluationToEmployeeAction } from "@/lib/actions/employees";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AssignmentOption } from "@/lib/data/admin";

export function EvaluationAssignmentDialog({
  employeeId,
  options,
  defaultOpen = false,
  triggerLabel = "تعيين تقييم جديد"
}: {
  employeeId: string;
  options: AssignmentOption;
  defaultOpen?: boolean;
  triggerLabel?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, pending] = useActionState(
    assignEvaluationToEmployeeAction,
    {}
  );
  const disabled = options.activeQuestionCount < 1;

  useEffect(() => {
    if (defaultOpen && !dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }, [defaultOpen]);

  return (
    <>
      <Button
        type="button"
        size="sm"
        onClick={() => dialogRef.current?.showModal()}
      >
        <ClipboardPlus className="h-4 w-4" />
        {triggerLabel}
      </Button>

      <dialog
        ref={dialogRef}
        className="w-[min(720px,calc(100vw-2rem))] rounded-2xl border border-[var(--border)] p-0 text-right shadow-2xl backdrop:bg-black/35"
      >
        <div className="border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-black">تعيين تقييم</h3>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                سيتم إنشاء تعيين جديد مستقل لهذا الموظف.
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-white"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form action={formAction} className="grid gap-4 p-5 md:grid-cols-2">
          <input type="hidden" name="employeeId" value={employeeId} />

          <div className="space-y-2">
            <Label htmlFor={`evaluatorType-${employeeId}`}>نوع التقييم</Label>
            <select
              id={`evaluatorType-${employeeId}`}
              name="evaluatorType"
              defaultValue="self"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
            >
              <option value="self">تقييم ذاتي</option>
              <option value="manager">تقييم مدير</option>
              <option value="admin">تقييم إدارة</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`cycleId-${employeeId}`}>دورة التقييم</Label>
            <select
              id={`cycleId-${employeeId}`}
              name="cycleId"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
            >
              <option value="">بدون دورة</option>
              {options.cycles.map((cycle) => (
                <option key={cycle.id} value={cycle.id}>
                  {cycle.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`templateId-${employeeId}`}>قالب أو مجموعة الأسئلة</Label>
            <select
              id={`templateId-${employeeId}`}
              name="templateId"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
            >
              <option value="">أسئلة المنصب الحالية</option>
              {options.templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`dueAt-${employeeId}`}>تاريخ الاستحقاق</Label>
            <input
              id={`dueAt-${employeeId}`}
              name="dueAt"
              type="date"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
            />
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 py-3 text-sm font-semibold md:col-span-2">
            <input name="allowPastDue" type="checkbox" className="h-4 w-4 accent-[var(--primary)]" />
            تأكيد استخدام تاريخ سابق إذا لزم
          </label>

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor={`notes-${employeeId}`}>ملاحظات اختيارية</Label>
            <Textarea id={`notes-${employeeId}`} name="notes" />
          </div>

          {disabled ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 md:col-span-2">
              لا يمكن تعيين تقييم قبل إضافة سؤال نشط ومعتمد لمنصب الموظف.
            </p>
          ) : null}
          {state.error ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 md:col-span-2">
              {state.error}
            </p>
          ) : null}
          {state.success ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 md:col-span-2">
              {state.success}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 md:col-span-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => dialogRef.current?.close()}
            >
              لاحقا
            </Button>
            <Button type="submit" disabled={pending || disabled}>
              {pending ? "جار التعيين..." : "تعيين التقييم"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
