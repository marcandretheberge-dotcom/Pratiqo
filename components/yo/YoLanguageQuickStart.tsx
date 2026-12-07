import Link from "next/link";
import { ArrowRight, BookOpen, MapPin, MessagesSquare } from "lucide-react";
import { CompanionAvatar } from "@/components/companion/CompanionAvatar";
import { YoLanguageBadge } from "@/components/yo/YoLanguageBadge";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { getYoPublicLanguages } from "@/lib/yo/publicCatalog";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { studyHref } from "@/lib/yo/study/navigation";
import { fieldMissions } from "@/lib/yo/scenarios/fieldMissions";
import type { YoLocale } from "@/lib/yo/types";

/**
 * Secondary routes share one quiet pill style so the card's main link (start
 * the language) stays the obvious first action. Pills are 44 px tall touch
 * targets with a visible keyboard focus outline.
 */
const PILL_CLASS =
  "inline-flex min-h-11 max-w-full items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50/70 px-2.5 text-xs font-semibold text-emerald-900 transition hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

/** Direct learning links stay primary; the program is an optional discovery link. */
export function YoLanguageQuickStart({ locale }: { locale: YoLocale }) {
  const languages = getYoPublicLanguages();
  return <section data-testid="yo-language-quick-start" className="w-full min-w-0">
    <div className="mb-5 flex items-center gap-4">
      <CompanionAvatar visualId="travel" state="map" locale={locale} size="sm" compact />
      <div className="min-w-0">
        <h2 className="text-2xl font-bold text-emerald-950">{t(lstr("Quelle langue veux-tu vivre ?", "Which language will you explore?", "¿Qué idioma quieres vivir?"), locale)}</h2>
        <p className="mt-1 text-sm text-emerald-900">{t(lstr("Je suis Yoppo. On fait le premier pas ensemble ?", "I’m Yoppo. Shall we take the first step together?", "Soy Yoppo. ¿Damos el primer paso juntos?"), locale)}</p>
      </div>
    </div>
    <ul className="grid min-w-0 gap-3 md:grid-cols-2" aria-label={t(lstr("Choisis ta langue", "Pick your language", "Elige tu idioma"), locale)}>
      {languages.map(item => {
        const presentationLocale = item.presentationLocales.includes(locale) ? locale : "fr";
        const target = learningLanguageId(item.inLanguage);
        const practice = fieldMissions.find(mission => mission.targetLang === item.inLanguage);
        return <li key={item.slug} className="flex min-w-0 flex-col rounded-xl border border-emerald-100 bg-white text-emerald-950 shadow-sm transition hover:border-emerald-200 hover:shadow-md">
          <Link href={buildYoLocaleHref(item.path, locale)} className="group flex min-h-24 min-w-0 items-center gap-3 rounded-t-xl p-4 transition hover:bg-emerald-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
            <YoLanguageBadge language={item.badge} ariaLabel={t(item.name, locale)} />
            <span className="min-w-0 flex-1"><span className="block break-words text-base font-bold">{t(item.name, locale)}</span><span className="mt-1 block text-xs leading-relaxed text-gray-600">{t(item.detail, locale)}</span></span>
            <ArrowRight size={18} className="shrink-0 text-emerald-700 transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <div className="mt-auto flex min-w-0 flex-wrap gap-2 border-t border-emerald-50 px-3 py-3 sm:px-4">
            <Link href={buildYoLocaleHref(item.landingRoute, presentationLocale)} hrefLang={presentationLocale} className={PILL_CLASS}>
              <BookOpen size={14} className="shrink-0" aria-hidden />
              {t(lstr("Programme", "Program", "Programa"), locale)}
              {presentationLocale !== locale ? " (FR)" : ""}
              <span className="sr-only"> : {t(item.name, locale)}</span>
            </Link>
            {target && <Link href={studyHref(target, "intermediate", locale)} className={PILL_CLASS}>
              <MessagesSquare size={14} className="shrink-0" aria-hidden />
              {t(lstr("Conversation intermédiaire", "Intermediate conversation", "Conversación intermedia"), locale)}<span className="sr-only"> · {t(item.name, locale)}</span>
            </Link>}
            {practice && <a className={PILL_CLASS} href={`/practice/field/${practice.id}/index.html?lang=${locale}`}>
              <MapPin size={14} className="shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{t(lstr("Mission", "Mission", "Misión"), locale)} · {practice.title[locale]}</span>
            </a>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
