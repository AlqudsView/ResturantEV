"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveBranchAction } from "@/lib/actions/admin-crud";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BranchAdminRow } from "@/lib/data/admin";

export function BranchForm({ branch }: { branch?: BranchAdminRow }) {
  const [state, formAction, pending] = useActionState(saveBranchAction, {});

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      {branch ? <input type="hidden" name="id" value={branch.id} /> : null}
      <div className="space-y-2">
        <Label htmlFor={`branch-name-ar-${branch?.id ?? "new"}`}>اسم الفرع</Label>
        <Input
          id={`branch-name-ar-${branch?.id ?? "new"}`}
          name="name_ar"
          defaultValue={branch?.nameAr}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`branch-name-en-${branch?.id ?? "new"}`}>الاسم بالإنجليزية</Label>
        <Input
          id={`branch-name-en-${branch?.id ?? "new"}`}
          name="name_en"
          defaultValue={branch?.nameEn ?? ""}
        />
      </div>
      <div className="space-y-2 lg:col-span-2">
        <Label htmlFor={`branch-location-${branch?.id ?? "new"}`}>الموقع</Label>
        <Input
          id={`branch-location-${branch?.id ?? "new"}`}
          name="location"
          defaultValue={branch?.location ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`branch-manager-${branch?.id ?? "new"}`}>مدير الفرع</Label>
        <Input
          id={`branch-manager-${branch?.id ?? "new"}`}
          name="manager_name"
          defaultValue={branch?.managerName ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`branch-manager-email-${branch?.id ?? "new"}`}>بريد المدير</Label>
        <Input
          id={`branch-manager-email-${branch?.id ?? "new"}`}
          name="manager_email"
          type="email"
          defaultValue={branch?.managerEmail ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`branch-phone-${branch?.id ?? "new"}`}>الهاتف</Label>
        <Input
          id={`branch-phone-${branch?.id ?? "new"}`}
          name="phone"
          defaultValue={branch?.phone ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`branch-status-${branch?.id ?? "new"}`}>الحالة</Label>
        <select
          id={`branch-status-${branch?.id ?? "new"}`}
          name="status"
          defaultValue={branch?.status ?? "active"}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="active">نشط</option>
          <option value="inactive">غير نشط</option>
        </select>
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
          {pending ? "جار الحفظ..." : branch ? "حفظ التعديل" : "إضافة الفرع"}
        </Button>
      </div>
    </form>
  );
}
