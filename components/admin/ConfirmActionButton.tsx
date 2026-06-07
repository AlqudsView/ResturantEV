"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type ConfirmActionButtonProps = {
  id: string;
  action: (formData: FormData) => void | Promise<void>;
  message: string;
  label?: string;
};

export function ConfirmActionButton({
  id,
  action,
  message,
  label = "تعطيل / حذف"
}: ConfirmActionButtonProps) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="danger" size="sm">
        <Trash2 className="h-4 w-4" />
        {label}
      </Button>
    </form>
  );
}
