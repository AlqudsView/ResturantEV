import Link from "next/link";
import { AuthShell } from "@/components/layout/auth-shell";
import { LoginForm } from "@/app/login/LoginForm";

export default function EmployeeLoginPage() {
  return (
    <AuthShell
      eyebrow="بوابة الفريق"
      title="أهلاً بفريق غماس"
      description="استخدم الحساب الذي وصلك من الإدارة للوصول إلى تقييماتك المعيّنة. إجاباتك تذهب للإدارة ضمن مسار آمن وواضح."
    >
      <LoginForm />
      <div className="mt-6 grid gap-2 border-t border-[var(--border)] pt-5 text-center text-sm font-bold">
        <Link className="text-[var(--primary)] hover:underline" href="/login">
          دخول الإدارة
        </Link>
      </div>
    </AuthShell>
  );
}
