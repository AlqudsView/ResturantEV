"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveReferenceAction } from "@/lib/actions/admin-crud";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PositionAdminRow, ReferenceAdminRow } from "@/lib/data/admin";

export function ReferenceForm({
  reference,
  positions
}: {
  reference?: ReferenceAdminRow;
  positions: PositionAdminRow[];
}) {
  const [state, formAction, pending] = useActionState(saveReferenceAction, {});

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      {reference ? <input type="hidden" name="id" value={reference.id} /> : null}
      <div className="space-y-2">
        <Label htmlFor={`reference-title-ar-${reference?.id ?? "new"}`}>اسم المعيار</Label>
        <Input
          id={`reference-title-ar-${reference?.id ?? "new"}`}
          name="title_ar"
          defaultValue={reference?.titleAr}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`reference-title-en-${reference?.id ?? "new"}`}>الاسم بالإنجليزية</Label>
        <Input
          id={`reference-title-en-${reference?.id ?? "new"}`}
          name="title_en"
          defaultValue={reference?.titleEn ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`reference-category-${reference?.id ?? "new"}`}>التصنيف</Label>
        <Input
          id={`reference-category-${reference?.id ?? "new"}`}
          name="category"
          defaultValue={reference?.category}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`reference-weight-${reference?.id ?? "new"}`}>الوزن الافتراضي</Label>
        <Input
          id={`reference-weight-${reference?.id ?? "new"}`}
          name="default_weight"
          type="number"
          min="0.1"
          max="10"
          step="0.1"
          defaultValue={reference?.defaultWeight ?? 1}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`reference-position-${reference?.id ?? "new"}`}>ينطبق على منصب</Label>
        <select
          id={`reference-position-${reference?.id ?? "new"}`}
          name="applies_to_position_id"
          defaultValue={reference?.appliesToPositionId ?? ""}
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
      <div className="space-y-2">
        <Label htmlFor={`reference-status-${reference?.id ?? "new"}`}>الحالة</Label>
        <select
          id={`reference-status-${reference?.id ?? "new"}`}
          name="status"
          defaultValue={reference?.status ?? "active"}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="active">نشط</option>
          <option value="inactive">غير نشط</option>
        </select>
      </div>
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`reference-description-${reference?.id ?? "new"}`}>الوصف</Label>
        <Textarea
          id={`reference-description-${reference?.id ?? "new"}`}
          name="description"
          defaultValue={reference?.description ?? ""}
          required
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
          {pending ? "جار الحفظ..." : reference ? "حفظ التعديل" : "إضافة المعيار"}
        </Button>
      </div>
    </form>
  );
}
