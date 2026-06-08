import { AuthShell } from "@/components/layout/auth-shell";
import { ResetPasswordForm } from "./ResetPasswordForm";

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="كلمة مرور جديدة"
      title="تحديث كلمة المرور"
      description="اكتب كلمة مرور جديدة لحسابك. بعد التحديث يمكنك استخدامها مباشرة في صفحة الدخول."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
