import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-extrabold transition duration-200 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-3 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-[0_10px_24px_rgba(152,40,40,0.22)] hover:-translate-y-0.5 hover:bg-[var(--primary-deep)] hover:shadow-[0_14px_30px_rgba(152,40,40,0.28)] focus-visible:outline-[var(--primary)]",
        secondary:
          "border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-sm hover:-translate-y-0.5 hover:border-[var(--primary)]/30 hover:bg-[var(--primary-soft)] focus-visible:outline-[var(--primary)]",
        ghost:
          "text-[var(--foreground)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-deep)] focus-visible:outline-[var(--primary)]",
        danger:
          "bg-[var(--danger)] text-white shadow-sm hover:-translate-y-0.5 hover:brightness-90 focus-visible:outline-[var(--danger)]"
      },
      size: {
        default: "h-11",
        sm: "h-9 px-3 text-xs",
        lg: "h-13 px-7 text-base",
        icon: "h-11 w-11 p-0"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
