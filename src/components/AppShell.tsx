"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useState } from "react";
import type { RoleValue } from "@/lib/constants";
import type { BrandingSetting } from "@/lib/settings";
import { pickText } from "@/lib/i18n";
import { LogoMark } from "./ui/LogoMark";
import { RolePill } from "./ui/Badges";
import { useLocale } from "./LocaleProvider";
import { LanguageSwitcher } from "./ui/LanguageSwitcher";

export interface ShellUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: RoleValue;
  scopeSummary: string;
}

interface NavTab {
  href: string;
  hi: string;
  hg: string;
  en: string;
  matchPrefix: string;
}

const TABS_BY_ROLE: Record<RoleValue, NavTab[]> = {
  MINISTER: [
    { href: "/report", hi: "रिपोर्ट", hg: "Report", en: "Report", matchPrefix: "/report" },
  ],
  BLOCK_HEAD: [
    { href: "/update", hi: "गांव अपडेट करें", hg: "Gaon Update", en: "Update Villages", matchPrefix: "/update" },
    { href: "/upload", hi: "शीट अपलोड", hg: "Sheet Upload", en: "Upload Sheet", matchPrefix: "/upload" },
    { href: "/report", hi: "मेरी रिपोर्ट", hg: "Meri Report", en: "My Report", matchPrefix: "/report" },
  ],
  ADMIN: [
    { href: "/admin", hi: "पार्टियां", hg: "Parties", en: "Parties", matchPrefix: "/admin" },
    { href: "/report", hi: "रिपोर्ट", hg: "Report", en: "Report", matchPrefix: "/report" },
    { href: "/admin/hierarchy", hi: "इलाके", hg: "Ilake / Areas", en: "Areas", matchPrefix: "/admin/hierarchy" },
    { href: "/admin/users", hi: "लोग", hg: "Log / People", en: "People", matchPrefix: "/admin/users" },
    { href: "/admin/audit", hi: "इतिहास", hg: "History", en: "History", matchPrefix: "/admin/audit" },
  ],
};

export function AppShell({
  user,
  branding,
  children,
}: {
  user: ShellUser;
  branding: BrandingSetting;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useLocale();
  const [loggingOut, setLoggingOut] = useState(false);

  const tabs = TABS_BY_ROLE[user.role];

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-paper">
      <div
        className="fixed inset-x-0 top-0 z-50 h-[3px] no-print"
        style={{ backgroundColor: "var(--accent)", opacity: 0.85 }}
      />

      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={tabs[0].href} className="flex min-w-0 items-center gap-2.5">
            <LogoMark shortName={branding.partyShortName} logoUrl={branding.logoUrl} size={34} />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold tracking-tight text-ink">
                {branding.partyName}
              </p>
              <p className="truncate text-[11px] text-ink-muted">{user.scopeSummary}</p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {/* Exact requested order: हिन्दी · Hinglish · English */}
            <LanguageSwitcher compact />

            <div className="hidden md:block">
              <RolePill role={user.role} />
            </div>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] font-medium text-ink-secondary hover:bg-surface-subtle"
              title="Log out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {pickText(locale, "बाहर", "Bahar", "Exit")}
              </span>
            </button>
          </div>
        </div>

        {tabs.length > 1 && (
          <div className="mx-auto flex max-w-[1160px] gap-1 overflow-x-auto px-4 sm:px-6">
            {tabs.map((tab) => {
              const active =
                tab.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(tab.matchPrefix);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className="relative whitespace-nowrap px-3.5 py-2.5 text-[14px] font-medium transition-colors"
                  style={{ color: active ? "var(--ink)" : "var(--ink-muted)" }}
                >
                  {pickText(locale, tab.hi, tab.hg, tab.en)}
                  {active && (
                    <span
                      className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-t-full"
                      style={{ backgroundColor: "var(--accent)" }}
                    />
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1160px] px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
