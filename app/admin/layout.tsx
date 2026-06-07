import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { AdminTopbar } from "@/components/layout/admin-topbar";
import { requireAdminProfile } from "@/lib/auth/session";
import { getOrganizationContext } from "@/lib/data/organization";

export default async function AdminLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const profile = await requireAdminProfile();
  const { settings } = await getOrganizationContext(profile);

  return (
    <div
      className="flex min-h-screen bg-[var(--background)]"
      dir={settings.defaultLanguage === "ar" ? "rtl" : "ltr"}
      lang={settings.defaultLanguage}
    >
      <AdminSidebar settings={settings} />
      <div className="min-w-0 flex-1">
        <AdminTopbar profile={profile} settings={settings} />
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
