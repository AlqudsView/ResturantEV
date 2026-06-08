import { AuthShell } from "@/components/layout/auth-shell";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="استرجاع الحساب"
      title="نسيت كلمة المرور؟"
      description="أدخل بريدك الإلكتروني وسنرسل لك رابطا آمنا لتعيين كلمة مرور جديدة."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
