import type { Metadata } from "next";
import { lstr } from "@/lib/yo/localize";

import { YoLanguageLandingPage } from "@/components/yo/YoLanguageLandingPage";
import { yopratiqoLandingContent } from "@/lib/yo/yopratiqoLandingContent";
import { buildYoPratiqoMetadata, resolveYoPratiqoPageLocale } from "@/lib/yo/yopratiqoSeo";
import { getYoPratiqoModuleBySlug } from "@/lib/yo/yopratiqoProductConfig";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}): Promise<Metadata> {
  const params = await searchParams;
  return buildYoPratiqoMetadata("englishLanding", params.lang);
}

export default async function YoEnglishLandingPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const params = await searchParams;
  const locale = resolveYoPratiqoPageLocale("englishLanding", params.lang);

  return (
    <YoLanguageLandingPage
      locale={locale}
      moduleConfig={getYoPratiqoModuleBySlug("anglais")}
      content={yopratiqoLandingContent.anglais}
      practiceEntry={{
        href: `/yo/langues/anglais/parcours?lang=${locale}`,
        eyebrow: lstr("12 unités", "12 units", "12 unidades"),
        title: lstr("Anglais — le parcours complet", "English — the full course", "Inglés — el curso completo"),
        body: lstr("Pratique les conversations, l’écoute et l’écriture dans des situations canadiennes.", "Practise conversation, listening and writing in Canadian situations.", "Practica conversación, escucha y escritura en situaciones canadienses."),
        cta: lstr("Ouvrir le parcours", "Open the course", "Abrir el curso"),
      }}
    />
  );
}
