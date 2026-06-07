import Link from "next/link";
import { AuthShell } from "@/components/layout/auth-shell";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="بوابة الإدارة"
      title="إدارة غماس بلدي"
      description="ادخل إلى لوحة التشغيل لمتابعة الفروع، فرق العمل، دورات التقييم، وفرص التحسين."
    >
      <LoginForm />
      <div className="mt-6 grid gap-2 border-t border-[var(--border)] pt-5 text-center text-sm font-bold">
        <Link className="text-[var(--primary)] hover:underline" href="/employee/login">
          دخول الموظف
        </Link>
        <Link className="text-[var(--muted-foreground)] hover:text-[var(--primary)]" href="/signup">
          إنشاء حساب إدارة جديد
        </Link>
      </div>
    </AuthShell>
  );
}
