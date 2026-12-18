import Image from "next/image";
import { DepartureFilm } from "@/components/yo/DepartureFilm";
import Link from "next/link";
import { BookOpen, ChevronRight, MessagesSquare, MessageCircle } from "lucide-react";
import { YoCourseSheet } from "@/components/yo/YoCourseSheet";
import { FirstWeekLink } from "@/components/yo/FirstWeekLink";
import { YoLanguageBadge } from "@/components/yo/YoLanguageBadge";
import { CourseStartAction } from "@/components/yo/study/StudyBookmark";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { getYoPublicLanguages } from "@/lib/yo/publicCatalog";
import { fieldMissions } from "@/lib/yo/scenarios/fieldMissions";
import { studyHref } from "@/lib/yo/study/navigation";
import type { YoLocale } from "@/lib/yo/types";

const copy = {
  cover: lstr("Yoppo monte à bord de l’avion.", "Yoppo boards the plane.", "Yoppo sube al avión."),
  choose: lstr("Choisis ta langue", "Choose a language", "Elige un idioma"),
  intermediate: lstr("Conversation intermédiaire", "Intermediate conversation", "Conversación intermedia"),
  program: lstr("Voir le programme", "View course outline", "Ver el programa"),
};
const nativeName: Record<string, string> = {
  "ko-KR": "한국어", "en-CA": "English", "fr-CA": "Français québécois", es: "Español", ja: "日本語",
  it: "Italiano", de: "Deutsch", "pt-BR": "Português do Brasil", "zh-Hans": "普通话",
};

export function YoLanguageQuickStart({ locale, headingLevel: Heading = "h2" }: {
  locale: YoLocale;
  headingLevel?: "h1" | "h2";
}) {
  const languages = getYoPublicLanguages();
  return (
    <section data-testid="yo-language-quick-start" lang={locale}
      className="yo-course-library mx-auto w-full min-w-0 max-w-4xl pt-[calc(0.5rem+var(--yo-picker-safe-top,env(safe-area-inset-top,0px)))] pb-[calc(6rem+env(safe-area-inset-bottom,0px))]">
      <header className="yo-course-cover">
        <Image src="/companion/travel/films/departure.webp" alt={t(copy.cover, locale)} width={768} height={512} loading="eager" unoptimized />
        <Heading className="relative z-10 max-w-[52%] text-balance font-bold leading-[1.03] tracking-tight">
          {t(copy.choose, locale)}
        </Heading>
      </header>
      <ul className="yo-course-list mt-4 grid min-w-0 md:grid-cols-2" aria-label={t(copy.choose, locale)}>
        {languages.map((item) => {
          const name = t(item.name, locale);
          const [rowName, programName] = name.split(" / ");
          const native = programName ?? nativeName[item.inLanguage];
          const presentationLocale = item.presentationLocales.includes(locale) ? locale : "fr";
          const target = learningLanguageId(item.inLanguage);
          const practice = fieldMissions.find(mission => mission.targetLang === item.inLanguage);
          const row = <>
            <span className="inline-flex shrink-0" aria-hidden="true">
              <YoLanguageBadge language={item.badge} size="sm" ariaLabel={t(item.name, locale)} />
            </span>
            <span className="min-w-0 flex-1 break-words text-left">
              <span className="block font-semibold leading-tight">{rowName}</span>
              {native && native !== rowName && <span lang={programName ? locale : item.inLanguage} className="yo-course-native">{native}</span>}
            </span>
            <ChevronRight size={17} aria-hidden="true" className="yo-course-chevron shrink-0" />
          </>;
          if (target === "es" || target === "ko") return <li key={item.slug} className="min-w-0">
            <Link className="yo-course-row" href={buildYoLocaleHref(item.landingRoute, locale)}>{row}</Link>
          </li>;
          return (
            <li key={item.slug} className="min-w-0">
              <YoCourseSheet label={name} locale={locale} row={row}>
                <p className="yo-course-description">{t(item.description, locale)}</p>
                {target === "it" && <FirstWeekLink city="bologne" locale={locale} />}
                <CourseStartAction language={target} locale={locale} entryHref={buildYoLocaleHref(item.path, locale)} courseName={name} />
                {target === "it" && <DepartureFilm city="bologne" locale={locale} mode="replay" />}
                {target && <Link href={studyHref(target, "intermediate", locale)} className="yo-course-link">
                  <MessagesSquare size={18} aria-hidden="true" />{t(copy.intermediate, locale)}
                </Link>}
                {practice && <a href={`/practice/field/${practice.id}/index.html?lang=${locale}`} className="yo-course-link">
                  <MessageCircle size={18} aria-hidden="true" />{practice.title[locale]}
                </a>}
                <Link data-yo-action="program" href={buildYoLocaleHref(item.landingRoute, presentationLocale)} hrefLang={presentationLocale} className="yo-course-link">
                  <BookOpen size={18} aria-hidden="true" />{t(copy.program, locale)}{presentationLocale !== locale ? " (FR)" : ""}
                </Link>
              </YoCourseSheet>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
