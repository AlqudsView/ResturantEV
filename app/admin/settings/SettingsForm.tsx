"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveSettingsAction } from "@/lib/actions/admin-crud";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OrganizationSettingsForAdmin } from "@/lib/data/admin";

export function SettingsForm({ settings }: { settings: OrganizationSettingsForAdmin }) {
  const [state, formAction, pending] = useActionState(saveSettingsAction, {});
  const scaleLabels = settings.evaluationScaleLabels;

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="organization_name">اسم المؤسسة</Label>
        <Input
          id="organization_name"
          name="organization_name"
          defaultValue={settings.organizationName}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="logo_url">رابط الشعار</Label>
        <Input id="logo_url" name="logo_url" defaultValue={settings.logoUrl ?? ""} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="default_language">اللغة الافتراضية</Label>
        <select
          id="default_language"
          name="default_language"
          defaultValue={settings.defaultLanguage}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="ar">العربية</option>
          <option value="en">English</option>
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="timezone">المنطقة الزمنية</Label>
        <Input id="timezone" name="timezone" defaultValue={settings.timezone} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="brand_color">لون الهوية</Label>
        <Input
          id="brand_color"
          name="brand_color"
          type="color"
          defaultValue={settings.brandColor}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="report_visibility">ظهور التقارير</Label>
        <select
          id="report_visibility"
          name="report_visibility"
          defaultValue={settings.reportVisibility}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 text-sm outline-none focus:border-[var(--primary)]"
        >
          <option value="admin_only">الإدارة فقط</option>
          <option value="manager_and_admin">المدير والإدارة</option>
          <option value="employee_after_review">بعد مراجعة الإدارة</option>
        </select>
      </div>
      <div className="grid gap-3 lg:col-span-2 lg:grid-cols-3">
        <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 py-3 text-sm font-semibold">
          <input
            name="allow_employee_comments"
            type="checkbox"
            defaultChecked={settings.allowEmployeeComments}
            className="h-4 w-4"
          />
          تعليقات الموظف
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 py-3 text-sm font-semibold">
          <input
            name="require_all_questions"
            type="checkbox"
            defaultChecked={settings.requireAllQuestions}
            className="h-4 w-4"
          />
          كل الأسئلة إلزامية
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 py-3 text-sm font-semibold">
          <input
            name="show_score_to_employee"
            type="checkbox"
            defaultChecked={settings.showScoreToEmployee}
            className="h-4 w-4"
          />
          عرض النتيجة للموظف
        </label>
      </div>
      <div className="space-y-3 lg:col-span-2">
        <Label>تسميات مقياس التقييم</Label>
        <div className="grid gap-3 md:grid-cols-5">
          {scaleLabels.map((option) => (
            <div key={option.value} className="space-y-2">
              <Label htmlFor={`scale_label_${option.value}`}>{option.value}</Label>
              <Input
                id={`scale_label_${option.value}`}
                name={`scale_label_${option.value}`}
                defaultValue={option.label}
                required
              />
            </div>
          ))}
        </div>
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
          {pending ? "جار الحفظ..." : "حفظ الإعدادات"}
        </Button>
      </div>
    </form>
  );
}
