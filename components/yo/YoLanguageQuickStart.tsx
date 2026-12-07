import Link from "next/link";
import { ChevronRight, MessageCircle } from "lucide-react";
import { CompanionAvatar } from "@/components/companion/CompanionAvatar";
import { YoLanguageBadge } from "@/components/yo/YoLanguageBadge";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { getYoPublicLanguages } from "@/lib/yo/publicCatalog";
import { fieldMissions } from "@/lib/yo/scenarios/fieldMissions";
import { studyHref } from "@/lib/yo/study/navigation";
import type { YoLocale } from "@/lib/yo/types";

const copy = {
  title: lstr("Quelle langue veux-tu vivre\u00a0?", "Which language will you explore?", "¿Qué idioma quieres vivir?"),
  greeting: lstr(
    "Je suis Yoppo. On fait le premier pas ensemble\u00a0?",
    "I’m Yoppo. Shall we take the first step together?",
    "Soy Yoppo. ¿Damos el primer paso juntos?",
  ),
  choose: lstr("Choisis ta langue", "Pick your language", "Elige tu idioma"),
  program: lstr("Programme", "Program", "Programa"),
  intermediate: lstr("Niveau intermédiaire", "Intermediate", "Nivel intermedio"),
};

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const secondary = `relative z-10 inline-flex min-h-11 max-w-full items-center rounded-xl px-2.5 text-sm font-medium text-slate-600 no-underline hover:bg-slate-100 hover:text-slate-900 ${focus}`;

export function YoLanguageQuickStart({ locale }: { locale: YoLocale }) {
  const languages = getYoPublicLanguages();

  return (
    <section
      data-testid="yo-language-quick-start"
      lang={locale}
      className="w-full min-w-0 bg-[#F8FAF9] pt-[calc(0.75rem+var(--yo-picker-safe-top,env(safe-area-inset-top,0px)))] pb-[calc(6rem+env(safe-area-inset-bottom,0px))]"
    >
      <header className="mb-4">
        <h2 className="text-balance text-2xl font-bold leading-tight tracking-tight text-emerald-950 sm:text-3xl">
          {t(copy.title, locale)}
        </h2>
        <div className="mt-3 flex items-center gap-3">
          <CompanionAvatar visualId="travel" state="map" locale={locale} size="md" compact label="Yoppo" className="w-16 sm:w-20" />
          <p className="max-w-md min-w-0 text-balance rounded-2xl rounded-bl-sm border border-emerald-900/10 bg-white px-3 py-2 text-sm leading-snug text-emerald-950">
            {t(copy.greeting, locale)}
          </p>
        </div>
      </header>

      <ul className="grid min-w-0 gap-3 md:grid-cols-2" aria-label={t(copy.choose, locale)}>
        {languages.map((item) => {
          const name = t(item.name, locale);
          const presentationLocale = item.presentationLocales.includes(locale) ? locale : "fr";
          const target = learningLanguageId(item.inLanguage);
          const practice = fieldMissions.find((mission) => mission.targetLang === item.inLanguage);

          return (
            <li
              key={item.slug}
              className="min-w-0 relative isolate flex flex-col rounded-2xl border border-emerald-900/10 bg-white p-3 text-emerald-950 shadow-sm sm:p-4"
            >
              {/* The link's pseudo-element covers the card. Each sibling action sits above it. */}
              <Link
                href={buildYoLocaleHref(item.path, locale)}
                className="group flex min-h-11 items-center gap-3 rounded-xl no-underline after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-emerald-700"
              >
                <span aria-hidden="true" className="inline-flex shrink-0">
                  <YoLanguageBadge language={item.badge} ariaLabel={t(item.name, locale)} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-lg font-bold leading-tight group-hover:text-emerald-700">{name}</span>
                  <span className="mt-0.5 block break-words text-sm leading-snug text-slate-600">{t(item.detail, locale)}</span>
                </span>
                <ChevronRight aria-hidden="true" size={20} className="shrink-0 text-emerald-700" />
              </Link>

              {practice && (
                <a
                  href={`/practice/field/${practice.id}/index.html?lang=${locale}`}
                  className={`relative z-10 mt-3 inline-flex min-h-11 items-center gap-2.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900 no-underline hover:bg-emerald-100 ${focus}`}
                >
                  <MessageCircle aria-hidden="true" size={18} className="shrink-0" />
                  <span className="min-w-0 break-words">{practice.title[locale]}</span>
                  <span className="sr-only"> · {name}</span>
                </a>
              )}

              <div className="mt-auto pt-2">
                <div className="flex flex-wrap items-center gap-x-1 border-t border-emerald-900/10 pt-1">
                  <Link
                    data-yo-action="program"
                    href={buildYoLocaleHref(item.landingRoute, presentationLocale)}
                    hrefLang={presentationLocale}
                    className={secondary}
                  >
                    {t(copy.program, locale)}{presentationLocale !== locale ? " (FR)" : ""}
                    <span className="sr-only"> · {name}</span>
                  </Link>
                  {target && (
                    <Link href={studyHref(target, "intermediate", locale)} className={secondary}>
                      {t(copy.intermediate, locale)}
                      <span className="sr-only"> · {name}</span>
                    </Link>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
