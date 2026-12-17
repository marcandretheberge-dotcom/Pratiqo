import { ArrowRight, MapPin } from "lucide-react";
import { lstr, t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

const journeys = {
  bologne: lstr("Bologne sous les portiques", "Bologna under the porticoes", "Bolonia bajo los pórticos"),
  montevideo: lstr("Montevideo au Palacio Salvo", "Montevideo at Palacio Salvo", "Montevideo en el Palacio Salvo"),
};

export function FirstWeekLink({ city, locale }: { city: keyof typeof journeys; locale: YoLocale }) {
  return (
    <a href={`/voyages/${city}/index.html?lang=${locale}`} hrefLang="fr"
      className="flex min-h-12 items-center gap-3 rounded-lg border border-[#bdd9cb] bg-[#f3faf6] p-4 text-left text-[#143e33] hover:bg-[#e7f5eb]">
      <MapPin aria-hidden size={22} className="shrink-0" />
      <span className="min-w-0">
        <strong className="block">{t(journeys[city], locale)}</strong>
        <span className="block text-sm">{t(lstr(
          "Semaine 1 gratuite · 5 séances et cahier PDF",
          "Free first week · 5 sessions and workbook in French",
          "Primera semana gratis · 5 sesiones y cuaderno en francés",
        ), locale)}</span>
      </span>
      <ArrowRight aria-hidden size={20} className="ml-auto shrink-0" />
    </a>
  );
}
