import type { Metadata } from "next";
import { OfficialInboxLink } from "@/components/inbox/OfficialInboxLink";
import { YoAppHeader } from "@/components/yo/YoAppHeader";
import { YoAppShell, YoAppShellScroller } from "@/components/yo/YoAppShell";
import { YoDesktopAppWorkspace } from "@/components/yo/YoDesktopAppWorkspace";
import { YoLanguageQuickStart } from "@/components/yo/YoLanguageQuickStart";
import { YoDocumentLanguage } from "@/components/yo/YoDocumentLanguage";
import { getYoLocale, lstr, t } from "@/lib/yo/localize";
import { buildYoCatalogItemList, buildYoPratiqoMetadata } from "@/lib/yo/yopratiqoSeo";
import { serializeJsonLd } from "@/lib/seo/jsonLd";

export const dynamic = "force-dynamic";
interface PageProps { searchParams: Promise<{ lang?: string | string[] }> }
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  return buildYoPratiqoMetadata("languageHub", params.lang);
}

export default async function YoLanguesPage({ searchParams }: PageProps) {
  const locale = getYoLocale((await searchParams).lang);
  const title = t(lstr("Langues", "Languages", "Idiomas"), locale);
  return <div data-testid="yo-langues-catalog" data-yo-langues-catalog="true" lang={locale}>
    <YoDocumentLanguage locale={locale} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildYoCatalogItemList(locale)) }} />
    <YoAppShell surfaceId="langues" background="bg-[#F8FAF9] dark:bg-[#10201e]" className="pt-[env(safe-area-inset-top,0px)] [--yo-picker-safe-top:0px]" header={
      <div data-testid="yo-langues-catalog-header"><YoAppHeader locale={locale} inbox={<OfficialInboxLink from="yo" locale={locale} />}
        backHref="/"
        backLabel={t(lstr("Retour à Pratiqo", "Back to Pratiqo", "Volver a Pratiqo"), locale)}
        title={title} selectorPath="/yo/langues" surfaceId="langues" /></div>
    }>
      <YoAppShellScroller>
        <YoDesktopAppWorkspace surfaceId="langues" centerMaxWidth="none" center={
          <div className="mx-auto w-full max-w-5xl py-3">
            <YoLanguageQuickStart locale={locale} headingLevel="h1" />
          </div>
        } />
      </YoAppShellScroller>
    </YoAppShell>
  </div>;
}
