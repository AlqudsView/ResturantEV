"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type PermanentDeleteState = {
  error?: string;
  success?: string;
};

type PermanentDeleteButtonProps = {
  id: string;
  action: (
    previousState: PermanentDeleteState,
    formData: FormData
  ) => Promise<PermanentDeleteState>;
  confirmationValue: string;
  description: string;
  label?: string;
};

export function PermanentDeleteButton({
  id,
  action,
  confirmationValue,
  description,
  label = "حذف نهائي"
}: PermanentDeleteButtonProps) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <div className="space-y-2">
      <form
        action={formAction}
        onSubmit={(event) => {
          const confirmed = window.confirm(
            `${description}\n\nهذا الإجراء نهائي ولا يمكن التراجع عنه.`
          );
          if (!confirmed) {
            event.preventDefault();
            return;
          }

          const typedValue = window.prompt(
            `للتأكيد، اكتب الاسم التالي كما هو:\n${confirmationValue}`
          );
          if (typedValue?.trim() !== confirmationValue.trim()) {
            event.preventDefault();
            window.alert("لم يتطابق الاسم. لم يتم الحذف.");
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <Button type="submit" variant="danger" size="sm" disabled={pending}>
          <Trash2 className="h-4 w-4" />
          {pending ? "جار الحذف..." : label}
        </Button>
      </form>
      {state.error ? (
        <p className="max-w-sm rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold leading-5 text-red-800">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="max-w-sm rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold leading-5 text-emerald-800">
          {state.success}
        </p>
      ) : null}
    </div>
  );
}
