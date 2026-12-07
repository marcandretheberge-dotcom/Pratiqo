"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n/types";
import { ProductMenu } from "@/components/ui/ProductMenu";
import PratiqoLogo from "@/components/PratiqoLogo";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { useLocale } from "@/lib/locale-context";
import { YoNavButton } from "@/components/yo/YoNavButton";
import { CafeNavLink } from "@/components/cafe/community/CafeNavLink";
import { resolveLoginHrefWithPendingTeacherIntent } from "@/lib/auth/pendingTeacherIntent";
import { CONNEXION_PATH } from "@/lib/auth/preAuthOnboardingIntent";

export function LandingHeader({ serverLocale }: { serverLocale?: Locale } = {}) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [loginHref, setLoginHref] = useState(CONNEXION_PATH);

  useEffect(() => {
    setLoginHref(resolveLoginHrefWithPendingTeacherIntent(CONNEXION_PATH));
  }, []);

  // A first visit can resolve the interface language after the server has rendered.
  useEffect(() => {
    if (serverLocale && locale !== serverLocale && document.cookie.split("; ").includes("pratiqo-locale=" + locale)) {
      router.refresh();
    }
  }, [locale, serverLocale, router]);

  const loginLabel = t("navLogin");
  const links = [
    { href: "/trouver-un-prof", label: t("findTeacher") },
    { href: "/devenir-enseignant", label: t("becomeTeacher") },
    { href: "/tarifs", label: t("navPricing") || "Tarifs" },
    { href: "/ressources", label: t("navResources") },
    { href: "/blog", label: t("navBlog") },
  ];

  return (
    <header className="product-safe-header sticky top-0 z-50 bg-white border-b border-[var(--product-line)] min-h-[calc(3.5rem+env(safe-area-inset-top))] flex items-center justify-between px-4 sm:px-6">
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
      <div className="flex items-center gap-2">
        <Link href={loginHref} prefetch={false} data-testid="landing-mobile-login-link"
          className="inline-flex min-h-11 items-center px-2 font-semibold text-teal-800">
          {loginLabel}
        </Link>
        <ProductMenu label={t("navOpenMenu")} id="landing-mobile-menu" testId="landing-mobile-menu">
          {links.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          <YoNavButton />
          <CafeNavLink full />
          <div className="product-menu-setting"><LocaleSwitcher variant="light" compact /></div>
        </ProductMenu>
      </div>
    </header>
  );
}
