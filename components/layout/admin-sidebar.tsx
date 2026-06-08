"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpenCheck,
  Building2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Gauge,
  Settings,
  Store,
  UsersRound
} from "lucide-react";
import type { Route } from "next";
import { GhmasLogo } from "@/components/brand/ghmas-logo";
import { cn } from "@/lib/utils";
import type { OrganizationRuntimeSettings } from "@/lib/data/organization";

export const adminLinks: Array<{ href: Route; label: string; icon: typeof Gauge }> = [
  { href: "/admin/dashboard", label: "لوحة التحكم", icon: Gauge },
  { href: "/admin/branches", label: "الفروع", icon: Store },
  { href: "/admin/positions", label: "المناصب", icon: Building2 },
  { href: "/admin/employees", label: "الموظفون", icon: UsersRound },
  { href: "/admin/references", label: "المراجع", icon: BookOpenCheck },
  { href: "/admin/questions", label: "بنك الأسئلة", icon: ClipboardList },
  { href: "/admin/evaluation-cycles", label: "دورات التقييم", icon: BarChart3 },
  { href: "/admin/reviews" as Route, label: "مراجعات المدير", icon: ClipboardCheck },
  { href: "/admin/reports", label: "التقارير", icon: FileText },
  { href: "/admin/settings", label: "الإعدادات", icon: Settings }
];

function NavigationLinks({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className={cn(mobile ? "grid grid-cols-2 gap-2" : "space-y-1.5")}>
      {adminLinks.map((link) => {
        const active =
          pathname === link.href ||
          (link.href !== "/admin/dashboard" && pathname.startsWith(`${link.href}/`));

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold transition",
              mobile
                ? active
                  ? "bg-[var(--primary)] text-white"
                  : "border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]"
                : active
                  ? "bg-[#fffaf2] !text-[#321513] shadow-[0_10px_26px_rgba(48,15,14,0.18)]"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-xl transition",
                mobile
                  ? active
                    ? "bg-white/15"
                    : "bg-[var(--muted)]"
                  : active
                    ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                    : "bg-white/8 group-hover:bg-white/12"
              )}
            >
              <link.icon className="h-4 w-4" />
            </span>
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-right leading-6",
                active && !mobile ? "!text-[#321513]" : null
              )}
            >
              {link.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminSidebar({ settings }: { settings: OrganizationRuntimeSettings }) {
  return (
    <aside className="brand-grid sticky top-0 hidden h-screen w-[18.5rem] shrink-0 overflow-y-auto bg-[var(--primary-deep)] px-4 py-5 text-white lg:block">
      <Link href="/admin/dashboard" className="block rounded-3xl border border-white/10 bg-white/6 p-4">
        <GhmasLogo priority className="mx-auto max-h-36 max-w-28 drop-shadow-xl" />
        <div className="mt-2 text-center">
          <p className="font-display text-xl font-black">غماس بلدي</p>
          <p className="mt-1 truncate text-xs text-white/55">
            {settings.organizationName}
          </p>
        </div>
      </Link>
      <div className="my-5 flex items-center gap-3 px-3 text-[10px] font-black uppercase tracking-[0.18em] text-white/35">
        <span>إدارة التشغيل</span>
        <span className="h-px flex-1 bg-white/10" />
      </div>
      <NavigationLinks />
      <div className="mt-6 rounded-2xl border border-white/10 bg-black/10 p-4 text-xs leading-6 text-white/60">
        <p className="font-bold text-white/85">صواني وكباب</p>
        <p>جودة الطعم تبدأ من جودة الفريق.</p>
      </div>
    </aside>
  );
}

export function AdminMobileNav() {
  return (
    <details className="group relative lg:hidden">
      <summary className="flex h-11 list-none items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 text-sm font-extrabold marker:hidden">
        <Gauge className="h-4 w-4 text-[var(--primary)]" />
        القائمة
      </summary>
      <div className="absolute left-0 top-14 z-50 w-[min(92vw,25rem)] rounded-3xl border border-[var(--border)] bg-[var(--paper)] p-3 shadow-[var(--shadow-lifted)]">
        <NavigationLinks mobile />
      </div>
    </details>
  );
}
