"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { savePositionAction } from "@/lib/actions/admin-crud";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PositionAdminRow } from "@/lib/data/admin";

export function PositionForm({ position }: { position?: PositionAdminRow }) {
  const [state, formAction, pending] = useActionState(savePositionAction, {});

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      {position ? <input type="hidden" name="id" value={position.id} /> : null}
      <div className="space-y-2">
        <Label htmlFor={`position-name-ar-${position?.id ?? "new"}`}>اسم المنصب</Label>
        <Input
          id={`position-name-ar-${position?.id ?? "new"}`}
          name="name_ar"
          defaultValue={position?.nameAr}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`position-name-en-${position?.id ?? "new"}`}>الاسم بالإنجليزية</Label>
        <Input
          id={`position-name-en-${position?.id ?? "new"}`}
          name="name_en"
          defaultValue={position?.nameEn ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`position-department-${position?.id ?? "new"}`}>القسم</Label>
        <Input
          id={`position-department-${position?.id ?? "new"}`}
          name="department"
          defaultValue={position?.department ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`position-status-${position?.id ?? "new"}`}>الحالة</Label>
        <select
          id={`position-status-${position?.id ?? "new"}`}
          name="status"
          defaultValue={position?.status ?? "active"}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="active">نشط</option>
          <option value="inactive">غير نشط</option>
        </select>
      </div>
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`position-description-${position?.id ?? "new"}`}>الوصف</Label>
        <Textarea
          id={`position-description-${position?.id ?? "new"}`}
          name="description_ar"
          defaultValue={position?.description ?? ""}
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
          {pending ? "جار الحفظ..." : position ? "حفظ التعديل" : "إضافة المنصب"}
        </Button>
      </div>
    </form>
  );
}
