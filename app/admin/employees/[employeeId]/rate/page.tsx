import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getManagerRatingForm } from "@/lib/data/admin";
import { ManagerRatingForm } from "./ManagerRatingForm";

export default async function ManagerRatePage({
  params
}: {
  params: Promise<{ employeeId: string }>;
}) {
  const { employeeId } = await params;
  const profile = await requireAdminProfile();
  const form = await getManagerRatingForm(profile, employeeId);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/admin/employees/${employeeId}`}
          className="inline-flex items-center gap-2 text-sm font-bold text-[var(--muted-foreground)]"
        >
          <ArrowRight className="h-4 w-4" />
          رجوع لملف الموظف
        </Link>
        <h2 className="mt-2 text-3xl font-black">تقييم المدير (DISC)</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          رأي المدير بشخصية الموظف، يتقارن مع التقييم الذاتي لكشف الفجوات.
        </p>
      </div>

      {form ? (
        <ManagerRatingForm {...form} />
      ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center text-sm font-semibold text-[var(--muted-foreground)]">
            لازم يكون للموظف تقييم DISC معيّن أول. عيّن تقييم من صفحة الموظف ثم ارجع لتقيّمه.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
