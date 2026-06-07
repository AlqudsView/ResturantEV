import Link from "next/link";
import { AuthShell } from "@/components/layout/auth-shell";
import { SignupForm } from "./SignupForm";

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="بدء التشغيل"
      title="جهّز فريق غماس بلدي"
      description="أنشئ حساب الإدارة، ثم أضف الفروع والمناصب والموظفين لتبدأ دورة تقييم واضحة ومبنية على مراجع التشغيل."
    >
      <SignupForm />
      <div className="mt-6 grid gap-2 border-t border-[var(--border)] pt-5 text-center text-sm font-bold">
        <Link className="text-[var(--primary)] hover:underline" href="/login">
          عندي حساب إدارة
        </Link>
        <Link className="text-[var(--muted-foreground)] hover:text-[var(--primary)]" href="/employee/login">
          دخول الموظف
        </Link>
      </div>
    </AuthShell>
  );
}
