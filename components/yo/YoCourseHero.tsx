import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { isYoPremiumModuleCheckoutEnabled } from "@/lib/yo/yopratiqoProductConfig";
import { cn } from "@/lib/utils";
import type { YoLocale } from "@/lib/yo/types";

type Copy = {
  title: string;
  ctaPrimary: string;
  level: string;
  enrollmentClosed: string;
};

const COPY: Record<YoLocale, Copy> = {
  fr: {
    title: "Espagnol pour ton voyage en République dominicaine",
    ctaPrimary: "Commencer gratuitement",
    enrollmentClosed: "Inscriptions au cours complet fermées",
    level: "Niveau A1 · 5 étapes",
  },
  en: {
    title: "Spanish for your Dominican Republic trip",
    ctaPrimary: "Start for free",
    enrollmentClosed: "Full course enrollment closed",
    level: "A1 · 5 stages",
  },
  es: {
    title: "Español para tu viaje a República Dominicana",
    ctaPrimary: "Empezar gratis",
    enrollmentClosed: "Inscripciones al curso completo cerradas",
    level: "Nivel A1 · 5 etapas",
  },
};

function safeLocale(locale: YoLocale | undefined): YoLocale {
  if (locale === "en" || locale === "es") return locale;
  return "fr";
}

/**
 * Centralized hrefs so the static smoke test can grep for them
 * and a future route refactor is caught by
 * tests/yo/yopratiqoCountryCourseAppHome.test.ts.
 */
const HREFS = {
  /** Real Intro deck route — replaces the legacy
   *  `#yo-intro-experience` in-page scroll anchor so the entry
   *  into the learning path feels app-like (lesson deck) rather
   *  than "scroll into a long page". */
  intro: "/yo/langues/espagnol/pays/republique-dominicaine/intro",
} as const;

export type YoCourseHeroProps = {
  locale: YoLocale;
  /** Country hero image — typically `module.heroImagePath`. */
  heroImagePath: string;
  /** Localized alt text — typically `t(module.heroImageAlt, locale)`. */
  heroImageAlt: string;
  /** Primary CTA destination — defaults to the free Intro deck. */
  primaryHref?: string;
  /** Primary CTA label — defaults to the locale "start for free" copy. */
  primaryLabel?: string;
  className?: string;
};

export function YoCourseHero({
  locale,
  heroImagePath,
  heroImageAlt,
  primaryHref,
  primaryLabel,
  className,
}: YoCourseHeroProps): React.JSX.Element {
  const l = safeLocale(locale);
  const copy = COPY[l];
  const resolvedPrimaryHref = primaryHref ?? HREFS.intro;
  const resolvedPrimaryLabel = primaryLabel ?? copy.ctaPrimary;

  return (
    <article
      data-testid="yo-course-hero"
      data-yo-course-hero="true"
      className={cn(
        "flex w-full flex-col items-stretch gap-5 rounded-[2rem] border border-[#E7DFCF] bg-white p-5 shadow-[0_18px_46px_rgba(23,38,66,0.07)] sm:gap-6 sm:p-6",
        className,
      )}
    >
      <div className="relative h-[clamp(8rem,23svh,14rem)] w-full overflow-hidden rounded-[1.5rem] border border-[#E7DFCF] bg-[#EFE7D6]">
        <Image
          src={heroImagePath}
          alt={heroImageAlt}
          fill
          sizes="(min-width: 1024px) 560px, (min-width: 640px) 540px, 100vw"
          priority
          className="object-cover"
        />
      </div>

      <p className="text-sm font-semibold text-[#42695a]">{copy.level}</p>
      <h1
        data-testid="yo-course-hero-title"
        className="font-yo-app-display text-[26px] font-semibold leading-[1.14] tracking-tight text-[#172642] sm:text-[30px]"
      >
        {copy.title}
      </h1>

      <Link
        data-testid="yo-course-hero-primary-cta"
        data-yo-course-hero-primary-href={resolvedPrimaryHref}
        href={resolvedPrimaryHref}
        className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#13A085] px-6 py-4 text-base font-bold text-white shadow-[0_14px_30px_rgba(19,160,133,0.26)] transition hover:bg-[#16B597]"
      >
        {resolvedPrimaryLabel}
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </Link>
      {!isYoPremiumModuleCheckoutEnabled("dr-spanish-a1") && (
        <p className="text-sm text-[#526458]">{copy.enrollmentClosed}</p>
      )}
    </article>
  );
}

export default YoCourseHero;
