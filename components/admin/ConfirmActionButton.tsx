"use client";

import { Power, Trash2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

type ConfirmActionButtonProps = {
  id: string;
  action: (formData: FormData) => void | Promise<void>;
  message: string;
  label?: string;
  variant?: ButtonProps["variant"];
  icon?: "power" | "trash";
};

export function ConfirmActionButton({
  id,
  action,
  message,
  label = "تعطيل / حذف",
  variant = "danger",
  icon = "trash"
}: ConfirmActionButtonProps) {
  const Icon = icon === "power" ? Power : Trash2;

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant={variant} size="sm">
        <Icon className="h-4 w-4" />
        {label}
      </Button>
    </form>
  );
}
