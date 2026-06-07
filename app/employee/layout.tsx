import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GhmasLogo } from "@/components/brand/ghmas-logo";
import { logoutAction } from "@/lib/actions/auth";
import { requireEmployeeProfile } from "@/lib/auth/session";
import { getOrganizationContext } from "@/lib/data/organization";

export default async function EmployeeLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const profile = await requireEmployeeProfile();
  const { settings } = await getOrganizationContext(profile);

  return (
    <div
      className="min-h-screen bg-[var(--background)]"
      dir={settings.defaultLanguage === "ar" ? "rtl" : "ltr"}
      lang={settings.defaultLanguage}
    >
      <header className="brand-grid border-b border-white/10 bg-[var(--primary-deep)] text-white">
        <div className="container-shell flex items-center justify-between gap-3 py-3">
          <Link href="/employee" className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/8">
              <GhmasLogo priority className="w-9" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-black">غماس بلدي</span>
              <span className="block truncate text-[10px] font-bold text-white/50">
                {settings.organizationName}
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Badge className="hidden border-white/10 bg-white/8 text-white sm:inline-flex">
              بوابة الفريق
            </Badge>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/10 hover:text-white"
              >
                تسجيل الخروج
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="container-shell py-7 sm:py-10">{children}</main>
    </div>
  );
}
