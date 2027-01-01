"use client";

import { useAuth } from "@/components/AuthProvider";
import { OfficialInboxLink } from "@/components/inbox/OfficialInboxLink";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, UserRound, X } from "lucide-react";
import PratiqoLogo from "@/components/PratiqoLogo";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { useLocale } from "@/lib/locale-context";
import { YoNavButton } from "@/components/yo/YoNavButton";
import { CafeNavLink } from "@/components/cafe/community/CafeNavLink";
import { resolveLoginHrefWithPendingTeacherIntent } from "@/lib/auth/pendingTeacherIntent";
import { CONNEXION_PATH } from "@/lib/auth/preAuthOnboardingIntent";

export function LandingHeader() {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const signedIn = user && !user.is_anonymous;
  const [loginHref, setLoginHref] = useState(CONNEXION_PATH);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setLoginHref(resolveLoginHrefWithPendingTeacherIntent(CONNEXION_PATH));
  }, []);

  const loginLabel = t("navLogin");
  const mobileLinks = [
    { href: "/cafe", label: "Café des langues" },
    { href: "/trouver-un-prof", label: t("findTeacher") },
    { href: "/devenir-enseignant", label: t("becomeTeacher") },
    { href: "/tarifs", label: t("navPricing") || "Tarifs" },
    { href: "/ressources", label: t("navResources") },
    { href: "/blog", label: t("navBlog") },
    { href: signedIn ? "/dashboard" : loginHref, label: signedIn ? t("dashboard") : loginLabel, prefetch: false },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-[#D3D1C7] h-14 flex items-center justify-between px-4 sm:px-6">
      <Link href="/" className="flex items-center gap-2">
        <span className="sm:hidden">
          <PratiqoLogo variant="icon" size="sm" priority={false} fetchPriority="low" loading="lazy" />
        </span>
        <span className="hidden sm:block md:hidden">
          <PratiqoLogo variant="full" size="sm" priority={false} fetchPriority="low" loading="lazy" />
        </span>
        <span className="hidden md:block">
          <PratiqoLogo variant="full" size="md" priority={false} fetchPriority="low" loading="lazy" />
        </span>
      </Link>
      <div className="flex items-center gap-2 sm:gap-3">
        <OfficialInboxLink from="pratiqo" locale={locale} />
        <CafeNavLink />
        <div className="hidden lg:flex items-center gap-3">
          <YoNavButton />
          <LocaleSwitcher variant="light" />
        </div>
        <Link
          href="/tarifs"
          className="hidden lg:inline-flex items-center text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          {t("navPricing") || "Tarifs"}
        </Link>
        <Link
          href="/ressources"
          className="hidden lg:inline-flex items-center text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          {t("navResources")}
        </Link>
        <Link
          href="/devenir-enseignant"
          className="hidden lg:inline-flex items-center rounded-xl border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-700/8 transition-colors"
        >
          {t("becomeTeacher")}
        </Link>
        {signedIn ? (
          <Link href="/dashboard" prefetch={false} aria-label={t("dashboard")}
            className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 lg:px-4">
            <UserRound className="h-5 w-5 lg:hidden" aria-hidden="true" />
            <span className="hidden lg:inline">{t("dashboard")}</span>
          </Link>
        ) : <Link
          href={loginHref}
          prefetch={false}
          data-testid="landing-mobile-login-link"
          className="inline-flex min-h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-teal-700 px-3 text-sm font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:px-4"
        >
          {loginLabel}
        </Link>}
        <button
          type="button"
          aria-label={mobileMenuOpen ? t("navCloseMenu") : t("navOpenMenu")}
          aria-expanded={mobileMenuOpen}
          aria-controls="landing-mobile-menu"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 lg:hidden"
          data-testid="landing-mobile-menu-button"
        >
          {mobileMenuOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
        </button>
      </div>
      {mobileMenuOpen ? (
        <div
          id="landing-mobile-menu"
          className="absolute left-4 right-4 top-[calc(100%+8px)] rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_20px_60px_rgba(15,23,42,0.16)] lg:hidden"
          data-testid="landing-mobile-menu"
        >
          <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
            <YoNavButton variant="mobile" />
            <LocaleSwitcher variant="light" compact />
          </div>
          <nav aria-label={t("navMobileMenuLabel")} className="grid gap-1">
            {mobileLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.prefetch}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
