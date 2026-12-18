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
      className="yo-week-preview flex min-h-12 items-center gap-3 rounded-lg border border-[#bdd9cb] bg-[#f3faf6] p-4 text-left text-[#143e33] hover:bg-[#e7f5eb]">
      <MapPin aria-hidden size={22} className="shrink-0" />
      <span className="min-w-0">
        <span className="yo-week-label mb-1 block text-sm font-bold text-[#166354]">
          {t(lstr("Semaine 1 gratuite", "Free first week", "Primera semana gratis"), locale)}
        </span>
        <strong className="block">{t(journeys[city], locale)}</strong>
        <span className="block text-sm">{t(lstr(
          "5 séances et cahier PDF",
          "5 sessions and PDF workbook in French",
          "5 sesiones y cuaderno PDF en francés",
        ), locale)}</span>
      </span>
      <ArrowRight aria-hidden size={20} className="ml-auto shrink-0" />
    </a>
  );
}
