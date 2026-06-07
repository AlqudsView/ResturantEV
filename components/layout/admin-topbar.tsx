import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminMobileNav } from "@/components/layout/admin-sidebar";
import { GhmasLogo } from "@/components/brand/ghmas-logo";
import { logoutAction } from "@/lib/actions/auth";
import type { OrganizationRuntimeSettings } from "@/lib/data/organization";
import type { Profile } from "@/types/app";

export function AdminTopbar({
  profile,
  settings
}: {
  profile: Profile;
  settings: OrganizationRuntimeSettings;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)]/80 bg-[var(--background)]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="hidden h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--primary)] sm:flex lg:hidden">
            <GhmasLogo className="w-8" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--primary)]">أهلاً وسهلاً</p>
            <h1 className="truncate text-lg font-black sm:text-xl">
              {profile.full_name ?? "الإدارة"}
            </h1>
            <p className="mt-0.5 hidden truncate text-xs text-[var(--muted-foreground)] sm:block">
              {settings.organizationName}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <AdminMobileNav />
          <Badge tone="muted" className="hidden sm:inline-flex">
            {profile.role}
          </Badge>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              تسجيل الخروج
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
