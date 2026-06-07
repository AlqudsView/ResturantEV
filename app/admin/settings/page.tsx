import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminProfile } from "@/lib/auth/session";
import { getSettingsForAdmin } from "@/lib/data/admin";
import { SettingsForm } from "./SettingsForm";

export default async function SettingsPage() {
  const profile = await requireAdminProfile();
  const settings = await getSettingsForAdmin(profile);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black">الإعدادات</h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          احفظ هوية المؤسسة وقواعد ظهور التقارير وسلوك نموذج التقييم.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>إعدادات المؤسسة</CardTitle>
        </CardHeader>
        <CardContent>
          <SettingsForm settings={settings} />
        </CardContent>
      </Card>
    </div>
  );
}
