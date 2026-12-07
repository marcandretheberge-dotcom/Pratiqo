import Link from "next/link";
import { ArrowRight, ChevronDown, MessageCircle } from "lucide-react";
import { CompanionAvatar } from "@/components/companion/CompanionAvatar";
import { YoLanguageBadge } from "@/components/yo/YoLanguageBadge";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { getYoPublicLanguages } from "@/lib/yo/publicCatalog";
import { fieldMissions } from "@/lib/yo/scenarios/fieldMissions";
import { studyHref } from "@/lib/yo/study/navigation";
import type { YoLocale } from "@/lib/yo/types";

const copy = {
  choose: lstr("Choisis ta langue", "Choose a language", "Elige un idioma"),
  start: lstr("Commencer", "Start learning", "Empezar"),
  intermediate: lstr("Conversation intermédiaire", "Intermediate conversation", "Conversación intermedia"),
  program: lstr("Voir le programme", "View course outline", "Ver el programa"),
};

const action = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const textLink = "inline-flex min-h-11 items-center gap-2 rounded-md text-sm text-emerald-800 no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export function YoLanguageQuickStart({ locale, headingLevel: Heading = "h2" }: {
  locale: YoLocale;
  headingLevel?: "h1" | "h2";
}) {
  const languages = getYoPublicLanguages();
  return (
    <section
      data-testid="yo-language-quick-start"
      lang={locale}
      className="mx-auto grid w-full min-w-0 max-w-4xl items-start gap-5 pt-[calc(0.75rem+var(--yo-picker-safe-top,env(safe-area-inset-top,0px)))] pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-12 md:pt-[calc(2rem+var(--yo-picker-safe-top,env(safe-area-inset-top,0px)))]"
    >
      <header className="flex min-w-0 items-center gap-3 md:flex-col md:items-start md:gap-4">
        <CompanionAvatar visualId="travel" state="map" locale={locale} size="md" compact label="Yoppo" className="w-14 md:w-20" />
        <Heading className="min-w-0 text-balance text-2xl font-bold leading-tight tracking-tight text-emerald-950 md:max-w-xs md:text-4xl">
          {t(copy.choose, locale)}
        </Heading>
      </header>

      <ul className="min-w-0 divide-y divide-emerald-950/10 rounded-2xl border border-emerald-950/10 bg-white" aria-label={t(copy.choose, locale)}>
        {languages.map((item) => {
          const name = t(item.name, locale);
          const presentationLocale = item.presentationLocales.includes(locale) ? locale : "fr";
          const target = learningLanguageId(item.inLanguage);
          const practice = fieldMissions.find((mission) => mission.targetLang === item.inLanguage);
          return (
            <li key={item.slug} className="min-w-0">
              <details name="yo-quick-start-language" className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-2 text-emerald-950 hover:bg-emerald-50/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 sm:px-5 [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex shrink-0" aria-hidden="true">
                    <YoLanguageBadge language={item.badge} size="sm" ariaLabel={t(item.name, locale)} />
                  </span>
                  <span className="min-w-0 flex-1 break-words text-base font-semibold leading-snug">{name}</span>
                  <ChevronDown size={17} aria-hidden="true" className="shrink-0 text-emerald-800 group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-3 sm:px-5">
                  <div className="flex flex-wrap gap-2">
                    <Link href={buildYoLocaleHref(item.path, locale)} className={`${action} bg-emerald-800 text-white hover:bg-emerald-900`}>
                      {t(copy.start, locale)}<span className="sr-only"> · {name}</span><ArrowRight size={16} aria-hidden="true" />
                    </Link>
                    {target && (
                      <Link href={studyHref(target, "intermediate", locale)} className={`${action} border border-emerald-800/25 text-emerald-900 hover:bg-emerald-50`}>
                        {t(copy.intermediate, locale)}<span className="sr-only"> · {name}</span>
                      </Link>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-5">
                    {practice && (
                      <a href={`/practice/field/${practice.id}/index.html?lang=${locale}`} className={textLink}>
                        <MessageCircle size={16} aria-hidden="true" className="shrink-0" />
                        <span>{practice.title[locale]}</span>
                      </a>
                    )}
                    <Link data-yo-action="program" href={buildYoLocaleHref(item.landingRoute, presentationLocale)} hrefLang={presentationLocale} className={textLink}>
                      {t(copy.program, locale)}{presentationLocale !== locale ? " (FR)" : ""}
                      <span className="sr-only"> · {name}</span>
                    </Link>
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
