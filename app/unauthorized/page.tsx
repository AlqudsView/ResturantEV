import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function UnauthorizedPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>لا تملك صلاحية الوصول</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="leading-7 text-[var(--muted-foreground)]">
            هذه الصفحة مخصصة لصلاحيات مختلفة. تواصل مع الإدارة إذا كنت تعتقد أن هذا خطأ.
          </p>
          <Link href="/login" className={buttonVariants()}>
            العودة لتسجيل الدخول
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
