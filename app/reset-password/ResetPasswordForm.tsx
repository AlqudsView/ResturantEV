"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { createSupabasePasswordSetupClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const supabase = useMemo(() => createSupabasePasswordSetupClient(), []);
  const [linkStatus, setLinkStatus] = useState<"checking" | "ready" | "invalid">(
    "checking"
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      setLinkStatus(sessionError || !data.session ? "invalid" : "ready");
    });

    return () => {
      active = false;
    };
  }, [supabase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (password.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
      return;
    }

    if (password !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }

    setPending(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(
        "رابط تعيين كلمة المرور غير صالح أو انتهت مدته. اطلب رابطا جديدا من صفحة نسيت كلمة المرور."
      );
      setPending(false);
      return;
    }

    await supabase.auth.signOut({ scope: "local" });
    setSuccess("تم تعيين كلمة المرور بأمان. يمكنك الآن تسجيل الدخول.");
    setPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="password">كلمة المرور الجديدة</Label>
        <PasswordInput
          id="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">تأكيد كلمة المرور</Label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          required
          minLength={8}
          autoComplete="new-password"
        />
      </div>

      {linkStatus === "checking" ? (
        <p className="text-sm font-semibold text-[var(--muted-foreground)]">
          جار التحقق من رابط تعيين كلمة المرور...
        </p>
      ) : null}
      {linkStatus === "invalid" ? (
        <p className="text-sm font-semibold text-[var(--danger)]">
          الرابط غير صالح أو انتهت مدته. اطلب رابطا جديدا من صفحة نسيت كلمة
          المرور.
        </p>
      ) : null}
      {error ? (
        <p className="text-sm font-semibold text-[var(--danger)]">{error}</p>
      ) : null}
      {success ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
          {success}
        </p>
      ) : null}

      <Button
        className="w-full"
        disabled={pending || linkStatus !== "ready" || Boolean(success)}
      >
        <KeyRound className="h-4 w-4" />
        {pending ? "جار التحديث..." : "تحديث كلمة المرور"}
      </Button>

      <Link
        href="/login"
        className="block text-center text-sm font-bold text-[var(--muted-foreground)] hover:text-[var(--primary)]"
      >
        تسجيل الدخول
      </Link>
    </form>
  );
}
