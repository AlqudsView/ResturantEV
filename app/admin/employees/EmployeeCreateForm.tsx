"use client";

import Link from "next/link";
import type { Route } from "next";
import { useActionState } from "react";
import { UserPlus } from "lucide-react";
import { createEmployeeAction } from "@/lib/actions/employees";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EmployeeSetupOptions } from "@/lib/data/admin";

export function EmployeeCreateForm({ options }: { options: EmployeeSetupOptions }) {
  const [state, formAction, pending] = useActionState(createEmployeeAction, {});

  const disabled = options.branches.length === 0 || options.positions.length === 0;

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="fullName">اسم الموظف</Label>
        <Input id="fullName" name="fullName" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">بريد الموظف</Label>
        <Input id="email" name="email" type="email" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">الهاتف</Label>
        <Input id="phone" name="phone" />
      </div>
      <p className="rounded-xl bg-blue-50 px-3 py-3 text-sm font-semibold leading-6 text-blue-900 lg:col-span-2">
        لن يتم إنشاء أو تخزين كلمة مرور مؤقتة. سيصل للموظف رابط آمن ليختار
        كلمة المرور بنفسه.
      </p>
      <div className="space-y-2">
        <Label htmlFor="branchId">الفرع</Label>
        <select
          id="branchId"
          name="branchId"
          required
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          {options.branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="positionId">المنصب</Label>
        <select
          id="positionId"
          name="positionId"
          required
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          {options.positions.map((position) => (
            <option key={position.id} value={position.id}>
              {position.name}
            </option>
          ))}
        </select>
      </div>

      {state.error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 lg:col-span-2">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <div className="space-y-3 rounded-xl bg-emerald-50 px-3 py-3 text-sm font-semibold text-emerald-800 lg:col-span-2">
          <p>{state.success}</p>
          {state.warning ? (
            <p className="rounded-lg bg-amber-100 px-3 py-2 text-amber-900">
              {state.warning}
            </p>
          ) : null}
          {state.employeeId ? (
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/admin/employees/${state.employeeId}?assign=1` as Route}
                className={buttonVariants({ size: "sm" })}
              >
                تعيين تقييم الآن
              </Link>
              <Link
                href={`/admin/employees/${state.employeeId}` as Route}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                لاحقا
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="lg:col-span-2">
        <Button disabled={pending || disabled}>
          <UserPlus className="h-4 w-4" />
          {pending ? "جار إنشاء الموظف..." : "إنشاء موظف"}
        </Button>
      </div>
    </form>
  );
}
