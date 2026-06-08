"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Mail } from "lucide-react";
import { forgotPasswordAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, {});

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">البريد الإلكتروني</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </div>

      {state.error ? (
        <p className="text-sm font-semibold text-[var(--danger)]">{state.error}</p>
      ) : null}
      {state.success ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
          {state.success}
        </p>
      ) : null}

      <Button className="w-full" disabled={pending}>
        <Mail className="h-4 w-4" />
        {pending ? "جار إرسال الرابط..." : "إرسال رابط إعادة التعيين"}
      </Button>

      <Link
        href="/login"
        className="block text-center text-sm font-bold text-[var(--muted-foreground)] hover:text-[var(--primary)]"
      >
        العودة لتسجيل الدخول
      </Link>
    </form>
  );
}
