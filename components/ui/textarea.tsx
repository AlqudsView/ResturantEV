import * as React from "react";
import { cn } from "@/lib/utils";

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-28 w-full resize-y rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm outline-none transition placeholder:text-[var(--muted-foreground)]/75 hover:border-[var(--primary)]/35 focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10",
        className
      )}
      {...props}
    />
  );
}
