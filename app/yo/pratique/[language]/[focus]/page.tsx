import Link from "next/link";
import { notFound } from "next/navigation";
import { YoAppHeader } from "@/components/yo/YoAppHeader";
import { YoDocumentLanguage } from "@/components/yo/YoDocumentLanguage";
import { RememberStudy } from "@/components/yo/study/StudyBookmark";
import { StudyLinks } from "@/components/yo/study/StudyLinks";
import { learningLanguageId, learningLanguages } from "@/lib/yo/config/languages";
import { getYoLocale, lstr, t } from "@/lib/yo/localize";
import { loadStudyMaterial } from "@/lib/yo/study/material";
import { sceneTitles, studyFocuses, studyHref, studyScenes, studyTracks } from "@/lib/yo/study/navigation";
import { tasks } from "@/lib/yo/study/tasks";

type Props = {
  params: Promise<{ language: string; focus: string }>;
  searchParams: Promise<{ lang?: string | string[]; scene?: string | string[] }>;
};

export default async function StudyPage({ params, searchParams }: Props) {
  const [path, query] = await Promise.all([params, searchParams]);
  const language = learningLanguageId(path.language);
  const focus = studyFocuses.find(value => value === path.focus);
  const scene = query.scene === undefined ? "train" : studyScenes.find(value => value === query.scene);
  if (!language || !focus || !scene) notFound();

  const locale = getYoLocale(query.lang);
  const target = learningLanguages[language];
  const copy = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const lesson = (await loadStudyMaterial(language))[scene];
  const question = tasks[scene];
  const model = { intermediate: lesson.reply, grammar: lesson.grammarAnswer, vocabulary: lesson.vocabAnswer, travel: lesson.travelAnswer }[focus];
  const nextScene = studyScenes[studyScenes.indexOf(scene) + 1];
  const today = `/yo/aujourdhui?language=${language}&lang=${locale}`;
  const title = t(studyTracks[focus], locale);
  const todayLabel = copy("Aujourd’hui", "Today", "Hoy");

  return <div lang={locale} className="min-h-screen bg-[#f6f8f4] text-emerald-950">
    <RememberStudy language={language} focus={focus} scene={scene}/>
    <YoDocumentLanguage locale={locale}/>
    <YoAppHeader locale={locale} title={target.name[locale]} backHref={today} backLabel={todayLabel}
      selectorPath={studyHref(language, focus, locale, scene)} availableLocales={["fr", "en", "es"]} surfaceId="direct-study"/>
    <main className="mx-auto grid max-w-3xl gap-5 px-4 py-6 sm:px-8 sm:py-9">
      <header><div className="flex items-center justify-between gap-3"><p className="font-semibold text-emerald-700">{target.name[locale]}</p>
        <a href="#study-focus" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline underline-offset-4">{copy("Changer d’objectif", "Change focus", "Cambiar de objetivo")}</a></div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{title}</h1></header>
      <nav aria-label={copy("Situations", "Situations", "Situaciones")} className="flex flex-wrap gap-x-5">
        {studyScenes.map(item => <Link key={item} href={studyHref(language, focus, locale, item)} aria-current={scene === item ? "page" : undefined}
          className="inline-flex min-h-11 items-center text-sm text-emerald-800 underline-offset-4 hover:underline aria-[current=page]:font-bold aria-[current=page]:underline">
          {t(sceneTitles[item], locale)}
        </Link>)}
      </nav>
      <article key={`${language}-${focus}-${scene}-${locale}`} className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-xl font-bold">{t(sceneTitles[scene], locale)}</h2>
        {focus === "intermediate" && <blockquote lang={target.speechLocale} className="border-l-4 border-emerald-500 pl-4 text-xl leading-relaxed">{lesson.speaker}</blockquote>}
        {focus === "grammar" && <p lang={target.speechLocale} className="rounded-lg bg-emerald-50 p-4 font-medium">{lesson.grammarCue}</p>}
        <p id="study-task" className="leading-relaxed">{t(question[focus], locale)}</p>
        {focus === "grammar" && <details className="rounded-lg border border-emerald-100 p-3">
          <summary className="cursor-pointer font-semibold">{copy("Étudier la règle", "Study the pattern", "Estudiar la regla")}</summary>
          <p className="mt-2 text-sm leading-relaxed">{t(lesson.grammarNote, locale)}</p>
        </details>}
        {focus === "vocabulary" && <details className="rounded-lg border border-emerald-100 p-3">
          <summary className="cursor-pointer font-semibold">{copy("Consulter les trois expressions", "Look up the three expressions", "Consultar las tres expresiones")}</summary>
          <dl className="mt-3 space-y-2">{lesson.terms.map((term, i) => <div key={term} className="grid grid-cols-2 gap-3">
            <dt lang={target.speechLocale} className="font-medium">{term}</dt><dd>{t(question.meanings[i], locale)}</dd>
          </div>)}</dl>
        </details>}
        <div><label htmlFor="study-response" className="block font-semibold">{copy("Ta réponse", "Your response", "Tu respuesta")}</label>
          <textarea id="study-response" lang={target.speechLocale} aria-describedby="study-task" rows={3}
            className="mt-2 w-full rounded-lg border border-emerald-300 p-3 text-base focus:outline-2 focus:outline-emerald-700"/></div>
        <details className="rounded-lg bg-[#f3f5ed] p-4">
          <summary className="cursor-pointer font-semibold">{copy("Comparer avec une réponse possible", "Compare with a possible answer", "Comparar con una respuesta posible")}</summary>
          <p lang={target.speechLocale} className="mt-3 text-lg">{model}</p>
        </details>
        {nextScene ? <Link href={studyHref(language, focus, locale, nextScene)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white">
          {copy("Situation suivante", "Next situation", "Siguiente situación")} <span aria-hidden>→</span></Link> :
          <Link href={today} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">{todayLabel}</Link>}
      </article>
      <div id="study-focus"><StudyLinks language={language} locale={locale} active={focus} scene={scene}/></div>
    </main>
  </div>;
}
