"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Activity,
  Heart,
  Apple,
  CheckCircle2,
  LayoutDashboard,
} from "lucide-react";

export function HealthHeader() {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("Health");
  const navigation = useRef<HTMLElement>(null);

  const cleanPath = (pathname || "").replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
  const isSubpage = cleanPath !== "/health" && cleanPath.startsWith("/health/");
  const localize = (href: string) => (locale === "en" ? href : `/${locale}${href}`);

  const hi = locale === "hi";
  const navItems = [
    { href: "/health", label: hi ? "आज" : "Overview", icon: LayoutDashboard, exact: true },
    { href: "/health/journal", label: hi ? "मेरे ट्रैकर" : "My trackers", icon: Heart, exact: false },
    { href: "/health/tracker", label: hi ? "माहवारी कैलेंडर" : "Cycle & calendar", icon: Calendar, exact: false },
    { href: "/health/symptoms", label: hi ? "लक्षण" : "Symptoms", icon: Heart, exact: false },
    { href: "/health/activity", label: hi ? "गतिविधि" : "Activity", icon: Activity, exact: false },
    { href: "/health/nutrition", label: hi ? "पोषण" : "Nutrition", icon: Apple, exact: false },
    { href: "/health/check-in", label: hi ? "चेक-इन" : "Daily Check-in", icon: CheckCircle2, exact: false },
  ];

  const isActive = (href: string, exact: boolean) => {
    if (!pathname) return false;
    if (exact) {
      return cleanPath === href;
    }
    return (
      cleanPath === href ||
      cleanPath.startsWith(`${href}/`) ||
      (href === "/health/tracker" && cleanPath.startsWith("/health/cycle"))
    );
  };

  useEffect(() => {
    const nav = navigation.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    const tabBounds = active.getBoundingClientRect();
    const navBounds = nav.getBoundingClientRect();
    nav.scrollLeft += tabBounds.left - navBounds.left - (nav.clientWidth - active.clientWidth) / 2;
  }, [cleanPath]);

  return (
    <>
      <header className="signature-health-header mb-3 pt-6">
        <h1 className="font-display text-4xl tracking-tight text-ink md:text-5xl">{t("title")}</h1>
      </header>
      <div className="sticky top-[68px] z-20 mb-4 min-w-0 border-b border-peach bg-[#fcfaf5] py-2">
        {isSubpage && (
          <Link href={localize("/health")}
            className="mb-1 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-berry hover:bg-blush focus-visible:outline-berry">
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hi ? "हेल्थ हब पर वापस जाएँ" : t("backToHub")}
          </Link>
        )}
        <nav ref={navigation} aria-label={hi ? "हेल्थ हब के सेक्शन" : t("sectionsLabel")}
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto px-1 py-1">
          {navItems.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(href, exact);
            return (
              <Link key={href} href={localize(href)} aria-current={active ? "page" : undefined}
                className={`flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold focus-visible:outline-berry ${
                  active ? "bg-berry text-white" : "text-ink/70 hover:bg-white hover:text-ink"
                }`}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
