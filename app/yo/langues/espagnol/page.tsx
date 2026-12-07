import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CompanionAvatar } from "@/components/companion/CompanionAvatar";
import { YoAdaptiveStepShell } from "@/components/yo/YoAdaptiveStepShell";
import { YoAppHeader } from "@/components/yo/YoAppHeader";
import { YoDocumentLanguage } from "@/components/yo/YoDocumentLanguage";
import { YoLanguageBadge } from "@/components/yo/YoLanguageBadge";
import { CourseStartAction } from "@/components/yo/study/StudyBookmark";
import { StudyLinks } from "@/components/yo/study/StudyLinks";
import { buildYoLocaleHref, getYoLocale, lstr, t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";
import { buildYoPratiqoMetadata } from "@/lib/yo/yopratiqoSeo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: {
  searchParams: Promise<{ lang?: string | string[] }>;
}): Promise<Metadata> {
  const params = await searchParams;
  return buildYoPratiqoMetadata("spanishLanding", params.lang);
}

const title = lstr("Espagnol", "Spanish", "Español");
const destinations = lstr("Autres parcours", "Other courses", "Otros cursos");
const immersion = lstr("Voyage en République dominicaine", "Travel in the Dominican Republic", "Viaje a República Dominicana");
const level = lstr("Immersion culturelle · 5 modules", "Cultural immersion · 5 modules", "Inmersión cultural · 5 módulos");
const pathOptions = [
  { path: "/yo/langues/espagnol/parcours", title: lstr("Espagnol du quotidien", "Everyday Spanish", "Español cotidiano"),
    detail: lstr("12 unités", "12 units", "12 unidades") },
  { path: "/yo/langues/espagnol/intro", title: lstr("L’espagnol dans le monde", "Spanish around the world", "El español en el mundo"),
    detail: lstr("Introduction culturelle gratuite", "Free cultural introduction", "Introducción cultural gratis") },
];

function OtherCourses({ locale }: { locale: YoLocale }) {
  return <ul className="divide-y divide-[var(--product-line)]">
    {pathOptions.map(option => <li key={option.path}>
      <Link href={buildYoLocaleHref(option.path, locale)}
        className="flex min-h-14 items-center justify-between gap-3 rounded-lg px-1 py-3 hover:bg-[var(--product-soft)]">
        <span><span className="block font-semibold">{t(option.title, locale)}</span>
          <span className="text-sm text-[var(--product-muted)]">{t(option.detail, locale)}</span>
        </span>
        <ChevronRight size={16} aria-hidden="true" />
      </Link>
    </li>)}
  </ul>;
}

function ImmersionEntry({ locale, href }: { locale: YoLocale; href: string }) {
  return <>
    <div className="mb-4 flex items-center gap-3">
      <YoLanguageBadge language="do" ariaLabel={t(lstr("République dominicaine", "Dominican Republic", "República Dominicana"), locale)} size="sm" />
      <span role="img" aria-label="Yoppo" data-yo-spanish-hub-companion="yoppo">
        <CompanionAvatar visualId="travel" state="map" locale={locale} size="sm" compact />
      </span>
    </div>
    <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{t(immersion, locale)}</h2>
    <p className="mt-2 text-[var(--product-muted)]">{t(level, locale)}</p>
    <div className="yo-course-actions">
      <CourseStartAction language="es" locale={locale} entryHref={href} courseName={t(immersion, locale)} />
    </div>
    <StudyLinks language="es" locale={locale} showResume={false} />
  </>;
}

export default async function YoSpanishLandingPage({ searchParams }: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const params = await searchParams;
  const locale = getYoLocale(params.lang);
  const primaryHref = buildYoLocaleHref("/yo/langues/espagnol/pays/republique-dominicaine", locale);
  const backHref = buildYoLocaleHref("/yo/langues", locale);
  const backLabel = t(lstr("Langues", "Languages", "Idiomas"), locale);
  const header = (appearance: "mobile" | "desktop") => <YoAppHeader appearance={appearance} locale={locale} backHref={backHref} backLabel={backLabel}
    title={t(title, locale)} selectorPath="/yo/langues/espagnol" surfaceId="spanish-hub" />;
  const entry = <ImmersionEntry locale={locale} href={primaryHref} />;
  const otherCourses = <OtherCourses locale={locale} />;
  const otherLabel = t(destinations, locale);

  return <div lang={locale} className="product-course">
    <YoDocumentLanguage locale={locale} />
    <h1 className="sr-only">{t(title, locale)}</h1>
    <YoAdaptiveStepShell surfaceId="spanish-hub"
      mobile={{
        header: header("mobile"), locale, background: "bg-[var(--product-canvas)]",
        stepsAriaLabel: t(title, locale), rootBackHref: backHref, rootBackLabel: backLabel,
        lastStepNextHref: primaryHref, lastStepNextLabel: t(lstr("Immersion dominicaine", "Dominican immersion", "Inmersión dominicana"), locale),
        steps: [
          { id: "spanish-primary", label: t(immersion, locale), secondaryNextLabel: otherLabel,
            content: <div className="product-course-content w-full !pb-5">{entry}</div> },
          { id: "spanish-secondary", label: otherLabel, content: <div className="product-course-content w-full !pb-5">
            <h2 className="mb-3 text-2xl font-bold tracking-tight">{otherLabel}</h2>
            {otherCourses}
          </div> },
        ],
      }}
      desktop={{
        header: header("desktop"), background: "bg-[var(--product-canvas)]", centerMaxWidth: "2xl",
        center: <div className="product-course-content w-full">
          {entry}
          <details className="product-disclosure">
            <summary>{otherLabel}</summary>
            {otherCourses}
          </details>
        </div>,
      }}
    />
  </div>;
}
