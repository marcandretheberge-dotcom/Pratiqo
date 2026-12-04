"use client";

import { useId } from "react";
import Link from "next/link";
import { ShieldCheck, SlidersHorizontal } from "lucide-react";

import { useCookieConsent } from "@/components/privacy/CookieConsentProvider";
import { useLocale } from "@/lib/locale-context";

export function CookieConsentBanner() {
  const { t } = useLocale();
  const { bannerVisible, acceptAnalytics, acceptNecessaryOnly, openPreferences } = useCookieConsent();
  const titleId = useId();
  const descriptionId = useId();

  if (!bannerVisible) return null;

  return (
    <section
      role="region"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      // On phones this is a compact bar flush with the bottom edge, so it never covers
      // most of the page or the first question of YoPratiqo onboarding.
      className="fixed inset-x-0 bottom-0 z-[120] mx-auto max-w-5xl rounded-t-2xl border-t border-[#DCEAE3] bg-white px-3 pt-3 text-[#18231F] shadow-[0_-8px_30px_rgba(15,110,86,0.16)] backdrop-blur sm:inset-x-3 sm:bottom-5 sm:rounded-3xl sm:border sm:p-5 sm:shadow-[0_24px_80px_rgba(15,110,86,0.22)]"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}
      data-testid="cookie-consent-banner"
    >
      <div className="flex flex-col gap-3 sm:gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 gap-3">
          <div className="mt-1 hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 sm:flex">
            <ShieldCheck size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id={titleId} className="text-sm font-black text-[#10251F] sm:text-base">
              {t("cookieBannerTitle")}
            </h2>
            <p id={descriptionId} className="mt-1 max-w-3xl text-xs leading-snug text-[#56645F] sm:mt-2 sm:text-sm sm:leading-relaxed">
              {t("cookieBannerDescription")}{" "}
              <Link href="/legal/confidentialite" className="font-semibold text-teal-700 underline underline-offset-2">
                {t("footerPrivacy")}
              </Link>
            </p>
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2 md:min-w-[520px]">
          <button
            type="button"
            onClick={acceptAnalytics}
            className="min-h-11 rounded-2xl bg-teal-700 px-2 py-2 text-xs font-bold leading-tight sm:px-4 sm:py-3 sm:text-sm text-white transition hover:brightness-105 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
          >
            {t("cookieAcceptAnalytics")}
          </button>
          <button
            type="button"
            onClick={acceptNecessaryOnly}
            className="min-h-11 rounded-2xl border border-teal-700 bg-white px-2 py-2 text-xs font-bold leading-tight sm:px-4 sm:py-3 sm:text-sm text-teal-800 transition hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
          >
            {t("cookieNecessaryOnly")}
          </button>
          <button
            type="button"
            onClick={openPreferences}
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-[#DCEAE3] bg-[#F8FBF8] px-2 py-2 text-xs font-bold leading-tight sm:gap-2 sm:px-4 sm:py-3 sm:text-sm text-[#25312D] transition hover:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            {t("cookieManageChoices")}
          </button>
        </div>
      </div>
    </section>
  );
}
