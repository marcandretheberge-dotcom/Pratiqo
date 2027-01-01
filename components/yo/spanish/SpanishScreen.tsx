import type { ReactNode } from "react";
import { OfficialInboxLink } from "@/components/inbox/OfficialInboxLink";
import { YoAppHeader } from "../YoAppHeader";
import { YoDocumentLanguage } from "../YoDocumentLanguage";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

export function SpanishScreen({ locale, path, back, backLabel, children }: {
  locale: YoLocale; path: string; back: string; backLabel: string; children: ReactNode;
}) {
  return <div lang={locale} className="es-travel">
    <YoDocumentLanguage locale={locale}/>
    <YoAppHeader locale={locale} inbox={<OfficialInboxLink from="yo" locale={locale} />} surfaceId="spanish-travel" title="YoPratiqo" backLabel={backLabel}
      selectorPath={path} backHref={buildYoLocaleHref(back, locale)}/>
    <main className="es-content">{children}</main>
  </div>;
}
