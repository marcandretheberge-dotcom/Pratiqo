import type { ReactNode } from "react";
import Link from "next/link";
import { ProductMenu } from "@/components/ui/ProductMenu";
import { CafeNavLink } from "@/components/cafe/community/CafeNavLink";
import { RankingNavLink } from "./rankings/RankingNavLink";
import { EndVisitMenuItem } from "./GuestVisit";
import { learningHomeCopy } from "@/lib/yo/daily/learningHomeCopy";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

export function YoNavigationMenu({ locale, path, children, id, showToday = true }: {
  locale: YoLocale; path?: string; children: ReactNode; id?: string; showToday?: boolean;
}) {
  return <ProductMenu label={locale === "es" ? "Menú" : "Menu"} id={id}>
    {showToday && path !== "/yo/aujourdhui" && <Link href={buildYoLocaleHref("/yo/aujourdhui", locale)}>{learningHomeCopy[locale].today}</Link>}
    {path !== "/yo/classement" && <RankingNavLink locale={locale} />}
    <CafeNavLink preserveCourse full />
    <div className="product-menu-setting">
      <p>{{ fr: "Langue d’affichage", en: "Display language", es: "Idioma de la interfaz" }[locale]}</p>
      {children}
    </div>
    <EndVisitMenuItem />
  </ProductMenu>;
}
