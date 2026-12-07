import type { Metadata } from "next";
import { lstr } from "@/lib/yo/localize";

import { YoLanguageLandingPage } from "@/components/yo/YoLanguageLandingPage";
import { YoUpcomingModuleCard } from "@/components/yo/YoUpcomingModuleCard";
import type { YoLocale } from "@/lib/yo/types";
import { yopratiqoLandingContent } from "@/lib/yo/yopratiqoLandingContent";
import { buildYoPratiqoMetadata, resolveYoPratiqoPageLocale } from "@/lib/yo/yopratiqoSeo";
import { getYoPratiqoModuleBySlug } from "@/lib/yo/yopratiqoProductConfig";

export const dynamic = "force-dynamic";

// Locale-aware destination for the (noindex) Quebec French / Francisation
// workplace module shell. The three literals are intentional: the spec
// requires explicit `?lang=fr|en|es` (even for the default FR locale) so
// the URL always reads as a fully-qualified locale URL that the language
// switcher inside the shell can mirror back. We keep all three forms in
// the source — never compose them via `?lang=${locale}` only — so the
// discoverability test can pin each literal independently.
const MODULE_HREF_BY_LOCALE: Record<YoLocale, string> = {
  fr: "/yo/langues/francais-quebec/module-1?lang=fr",
  en: "/yo/langues/francais-quebec/module-1?lang=en",
  es: "/yo/langues/francais-quebec/module-1?lang=es",
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}): Promise<Metadata> {
  const params = await searchParams;
  return buildYoPratiqoMetadata("frenchQuebecLanding", params.lang);
}

export default async function YoFrenchQuebecLandingPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const params = await searchParams;
  const locale = resolveYoPratiqoPageLocale("frenchQuebecLanding", params.lang);
  const moduleHref = MODULE_HREF_BY_LOCALE[locale];

  return (
    <>
      <YoLanguageLandingPage
        locale={locale}
        moduleConfig={getYoPratiqoModuleBySlug("francais-quebec")}
        content={yopratiqoLandingContent["francais-quebec"]}
        entryHref="/yo/langues/francais-quebec/parcours"
        entryBadge={lstr("12 unités", "12 units", "12 unidades")}
      />
      <details className="product-disclosure mx-auto mb-12 w-full max-w-xl px-5">
        <summary>{lstr("Aperçu du module de travail", "Workplace module preview", "Vista previa del módulo laboral")[locale]}</summary>
        <YoUpcomingModuleCard locale={locale} href={moduleHref} />
      </details>
    </>
  );
}
