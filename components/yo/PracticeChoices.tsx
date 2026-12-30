"use client";

import { useId, useState } from "react";
import type { YoLocale } from "@/lib/yo/types";
import { FIRST_SUGGESTIONS, GOAL_IDS, GOALS, MAX_PHRASES, type PracticeChoice, type PracticeOffer, type SharedPractice } from "@/lib/yopratiqo/practiceChoices";
import { SharedLessons } from "./SharedLessons";

const copy = {
  fr: {
    goals: "Mes objectifs", phrases: "Des expressions de tes leçons", more: "Voir plus de suggestions", other: "Choisir une autre expression",
    chosen: (n: number) => n === 1 ? "1 choisie" : `${n} choisies`, most: `${MAX_PHRASES} expressions au maximum.`,
    lessons: (n: number) => n === 1 ? "Montrer aussi ma dernière leçon terminée" : `Montrer aussi mes ${n} dernières leçons terminées`,
    learner: { goals: "Mes objectifs", phrases: "Expressions à pratiquer", lessons: "Leçons terminées" },
    teacher: { goals: "Objectifs de l’élève", phrases: "Expressions à pratiquer", lessons: "Ce que l’élève a travaillé" },
  },
  en: {
    goals: "My goals", phrases: "Expressions from your lessons", more: "Show more suggestions", other: "Choose another expression",
    chosen: (n: number) => `${n} chosen`, most: `${MAX_PHRASES} expressions at most.`,
    lessons: (n: number) => n === 1 ? "Also show my latest finished lesson" : `Also show my ${n} latest finished lessons`,
    learner: { goals: "My goals", phrases: "Expressions to practise", lessons: "Finished lessons" },
    teacher: { goals: "The learner’s goals", phrases: "Expressions to practise", lessons: "What the learner has worked on" },
  },
  es: {
    goals: "Mis objetivos", phrases: "Expresiones de tus lecciones", more: "Ver más sugerencias", other: "Elegir otra expresión",
    chosen: (n: number) => n === 1 ? "1 elegida" : `${n} elegidas`, most: `${MAX_PHRASES} expresiones como máximo.`,
    lessons: (n: number) => n === 1 ? "Mostrar también mi última lección terminada" : `Mostrar también mis ${n} últimas lecciones terminadas`,
    learner: { goals: "Mis objetivos", phrases: "Expresiones para practicar", lessons: "Lecciones terminadas" },
    teacher: { goals: "Objetivos del estudiante", phrases: "Expresiones para practicar", lessons: "Lo que el estudiante ha trabajado" },
  },
} satisfies Record<YoLocale, object>;

const without = <T,>(list: readonly T[], item: T, keep: boolean) => keep ? [...list.filter(other => other !== item), item] : list.filter(other => other !== item);

function Tick({ label, checked, disabled, onChange, phrase }: { label: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; phrase?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-[#BFE3DC] bg-white px-3 py-2 has-[:disabled]:cursor-default has-[:disabled]:opacity-60">
      <input type="checkbox" className="size-5 shrink-0 accent-[#0F6E56]" checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} />
      <span className={phrase ? "min-w-0 break-words font-semibold" : "min-w-0"}>{label}</span>
    </label>
  );
}

/**
 * What the learner wants to practise. Every box starts empty and nothing is sent from here. The expressions are
 * suggestions, right answers included: the card never says that one was missed.
 */
export function PracticeChooser({ offer, suggestions, value, onChange, locale, disabled }: {
  offer: PracticeOffer; suggestions: readonly string[]; value: PracticeChoice; onChange: (value: PracticeChoice) => void; locale: YoLocale; disabled?: boolean;
}) {
  const t = copy[locale], moreId = useId();
  const [more, setMore] = useState(() => suggestions.slice(FIRST_SUGGESTIONS).some(phrase => value.phrases.includes(phrase)));
  const full = value.phrases.length >= MAX_PHRASES, first = more ? suggestions : suggestions.slice(0, FIRST_SUGGESTIONS);
  const others = offer.choices.map(({ title, phrases }) => ({ title, phrases: phrases.filter(phrase => !first.includes(phrase)) })).filter(lesson => lesson.phrases.length);
  const picked = value.phrases.filter(phrase => !first.includes(phrase)).length;
  const tick = (phrase: string, key: string) => (
    <Tick key={key} phrase label={phrase} checked={value.phrases.includes(phrase)} disabled={full && !value.phrases.includes(phrase)}
      onChange={checked => onChange({ ...value, phrases: without(value.phrases, phrase, checked) })} />
  );
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-5">
      <fieldset className="min-w-0">
        <legend className="mb-2 font-semibold">{t.goals}</legend>
        <div className="grid gap-2">
          {GOAL_IDS.map(goal => <Tick key={goal} label={GOALS[goal][locale]} checked={value.goals.includes(goal)}
            onChange={checked => onChange({ ...value, goals: GOAL_IDS.filter(other => without(value.goals, goal, checked).includes(other)) })} />)}
        </div>
      </fieldset>
      {suggestions.length > 0 && <fieldset className="min-w-0">
        <legend className="mb-2 font-semibold">{t.phrases}</legend>
        <div className="grid gap-2" id={moreId}>{first.map(phrase => tick(phrase, phrase))}</div>
        {!more && suggestions.length > FIRST_SUGGESTIONS && (
          <button type="button" aria-controls={moreId} aria-expanded={false} onClick={() => setMore(true)} className="mt-1 min-h-11 text-left font-semibold underline underline-offset-4">{t.more}</button>
        )}
        {others.length > 0 && <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
            <span aria-hidden className="text-lg leading-none">＋</span><span>{t.other}{picked > 0 && ` (${t.chosen(picked)})`}</span>
          </summary>
          <div className="max-h-80 space-y-4 overflow-y-auto rounded-xl border border-[#DDF4F1] p-3">
            {others.map(({ title, phrases }) => <fieldset key={title} className="min-w-0">
              <legend className="mb-1.5 text-[13px]">{title}</legend>
              <div className="grid gap-2">{phrases.map(phrase => tick(phrase, title + phrase))}</div>
            </fieldset>)}
          </div>
        </details>}
        {full && <p className="mt-2 text-xs" role="status">{t.most}</p>}
      </fieldset>}
      {offer.modules.length > 0 && <div>
        <Tick label={t.lessons(offer.modules.length)} checked={value.lessons} onChange={lessons => onChange({ ...value, lessons })} />
        {/* The exact list, before anything is shared. */}
        {value.lessons && <div className="mt-3"><SharedLessons lessons={offer.modules} /></div>}
      </div>}
    </fieldset>
  );
}

/** Exactly what is shared: the learner reads it before and after, and the teacher receives it. */
export function PracticeList({ practice, locale, reader }: { practice: SharedPractice; locale: YoLocale; reader: "learner" | "teacher" }) {
  const t = copy[locale][reader];
  return (
    <div className="space-y-4">
      {practice.goals.length > 0 && <div>
        <p className="text-xs">{t.goals}</p>
        <ul className="mt-1 space-y-1">{practice.goals.map(goal => <li key={goal} className="font-semibold">{GOALS[goal][locale]}</li>)}</ul>
      </div>}
      {practice.phrases.length > 0 && <div>
        <p className="text-xs">{t.phrases}</p>
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {practice.phrases.map(phrase => <li key={phrase} className="max-w-full rounded-lg border border-[#E8C98F] bg-[#FFF9EC] px-2.5 py-1 font-semibold text-[#5F3E0B]">{phrase}</li>)}
        </ul>
      </div>}
      {practice.modules.length > 0 && <div>
        <p className="mb-2 text-xs">{t.lessons}</p>
        <SharedLessons lessons={practice.modules} />
      </div>}
    </div>
  );
}
