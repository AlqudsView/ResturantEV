"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveCycleAction } from "@/lib/actions/admin-crud";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { BranchAdminRow, CycleAdminRow, PositionAdminRow } from "@/lib/data/admin";

export function CycleForm({
  cycle,
  branches,
  positions
}: {
  cycle?: CycleAdminRow;
  branches: BranchAdminRow[];
  positions: PositionAdminRow[];
}) {
  const [state, formAction, pending] = useActionState(saveCycleAction, {});

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      {cycle ? <input type="hidden" name="id" value={cycle.id} /> : null}
      <div className="space-y-2">
        <Label htmlFor={`cycle-name-${cycle?.id ?? "new"}`}>اسم الدورة</Label>
        <Input
          id={`cycle-name-${cycle?.id ?? "new"}`}
          name="name"
          defaultValue={cycle?.name ?? ""}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`cycle-status-${cycle?.id ?? "new"}`}>الحالة</Label>
        <select
          id={`cycle-status-${cycle?.id ?? "new"}`}
          name="status"
          defaultValue={cycle?.status ?? "draft"}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="draft">مسودة</option>
          <option value="active">نشطة</option>
          <option value="closed">مغلقة</option>
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`cycle-start-${cycle?.id ?? "new"}`}>تاريخ البداية</Label>
        <Input
          id={`cycle-start-${cycle?.id ?? "new"}`}
          name="start_date"
          type="date"
          defaultValue={cycle?.startDate ?? ""}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`cycle-end-${cycle?.id ?? "new"}`}>تاريخ النهاية</Label>
        <Input
          id={`cycle-end-${cycle?.id ?? "new"}`}
          name="end_date"
          type="date"
          defaultValue={cycle?.endDate ?? ""}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`cycle-branch-${cycle?.id ?? "new"}`}>الفرع</Label>
        <select
          id={`cycle-branch-${cycle?.id ?? "new"}`}
          name="branch_id"
          defaultValue={cycle?.branchId ?? ""}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="">كل الفروع</option>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.nameAr}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`cycle-position-${cycle?.id ?? "new"}`}>المنصب</Label>
        <select
          id={`cycle-position-${cycle?.id ?? "new"}`}
          name="position_id"
          defaultValue={cycle?.positionId ?? ""}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="">كل المناصب</option>
          {positions.map((position) => (
            <option key={position.id} value={position.id}>
              {position.nameAr}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`cycle-notes-${cycle?.id ?? "new"}`}>ملاحظات</Label>
        <Textarea
          id={`cycle-notes-${cycle?.id ?? "new"}`}
          name="notes"
          defaultValue={cycle?.notes ?? ""}
        />
      </div>
      {state.error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 lg:col-span-2">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 lg:col-span-2">
          {state.success}
        </p>
      ) : null}
      <div className="lg:col-span-2">
        <Button disabled={pending}>
          <Save className="h-4 w-4" />
          {pending ? "جار الحفظ..." : cycle ? "حفظ التعديل" : "إضافة الدورة"}
        </Button>
      </div>
    </form>
  );
}
