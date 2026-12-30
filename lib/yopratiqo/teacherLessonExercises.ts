import { NOTEBOOK_COURSE, VOYAGE_COURSE } from "@/lib/yo/spanish/montevideoStops";
import notebook from "@/lib/yo/spanish/valeriaPreview/stops.json";
import type { JapaneseCourseUnit } from "@/lib/yo/japaneseCourseTypes";

/**
 * What each exercise asks the learner to find, by exercise: always the lesson's own words, never what
 * the learner answered. Learners pick from these what they want to practise with a teacher. The device
 * puts first what deserves practice (./deviceSuggestions.ts); the server only knows this list.
 */
export type ExercisePhrases = Readonly<Record<string, string>>;

/** The notebook's last two exercises: understand this, then say this. « … » replaces the name of a place. */
const sentences = [
  ["Estoy en la puerta…", "Estoy en la puerta…"],
  ["¿Y para tomar?", "Un vaso de agua."],
  ["Seguí derecho hasta la plaza.", "Sigo derecho por…"],
  ["Te espero en la entrada.", "Voy para la entrada."],
  ["A la una, al lado de los libros.", "A la una, al lado de los libros."],
];

/**
 * The voyage's exercises where the learner writes or builds a phrase, by day and by place in the day.
 * « … » replaces what only makes sense in the story, like a character's name.
 */
const voyage: readonly Readonly<Record<number, string>>[] = [
  { 1: "Hola, buen día.", 2: "Me llamo… Soy de…", 3: "Me llamo…", 5: "¿Sos de…?", 6: "Me llamo…", 7: "Soy de…", 8: "Estoy en la puerta…" },
  { 1: "¿Dónde estás?", 2: "Ya voy.", 5: "Mirá el museo.", 6: "Escuchá el tambor.", 7: "¿Dónde vivís?" },
  { 0: "Estoy en…", 1: "Vivo en…", 2: "¿Vivís…?", 4: "Vivo en…", 5: "¿Tenés tiempo hoy?", 6: "¿Podés repetir?", 7: "Mi apellido es…" },
  { 2: "Voy al parque.", 3: "¿Dónde está el museo?", 4: "Se escribe con…" },
  { 1: "Estoy en la puerta…", 2: "¿Cómo te llamás?", 3: "Mañana no hay partido.", 5: "Estoy en la puerta…", 6: "¿Puede escribirlo?", 9: "estatua" },
];

/** « un vaso de agua » alone, then in a sentence: one expression to practise, not two. */
const words = (text: string) => text.toLocaleLowerCase("es").replace(/[^\p{L}\s]/gu, "").trim();
const once = (term: string, stop: number) => sentences[stop].find(sentence => words(sentence) === words(term)) ?? term;

/** By course, then by finished lesson. */
export const montevideoExercises: Readonly<Record<string, Readonly<Record<string, ExercisePhrases>>>> = {
  [NOTEBOOK_COURSE]: Object.fromEntries(["palacio-salvo", "mercado-del-puerto", "ciudad-vieja", "teatro-solis", "feria-y-rambla"].map((id, stop) =>
    [id, Object.fromEntries([...notebook[stop].vocab.map(word => once(word.term, stop)), ...sentences[stop]].map((phrase, round) => [`notebook:${stop}:${round}`, phrase]))])),
  [VOYAGE_COURSE]: Object.fromEntries(voyage.map((phrases, day) =>
    ["week-1-day-" + (day + 1), Object.fromEntries(Object.entries(phrases).map(([step, phrase]) => [`voyage:${day}:${step}`, phrase]))])),
};

/** Under the names the review list already uses (lib/yo/review/adapters.ts). Exercises without one phrase to find are left out. */
export function japaneseExercises({ id, activities, roleplay }: Pick<JapaneseCourseUnit, "id" | "activities" | "roleplay">): ExercisePhrases {
  const found: [string, string | undefined][] = activities.map(activity => ["course:" + id + ":practice:" + activity.id,
    activity.kind === "build" ? activity.phrase.ja : activity.kind === "reading" ? activity.answer
      : activity.kind === "match" ? undefined : activity.choices.find(choice => choice.id === activity.answerId)?.ja]);
  for (const turn of roleplay?.turns ?? []) found.push(["course:" + id + ":roleplay:" + turn.id, turn.choices.find(choice => choice.id === turn.answerId)?.ja]);
  // Some answers are written in the learner's language: they say nothing about their Japanese.
  return Object.fromEntries(found.filter((entry): entry is [string, string] => /[\u3040-\u30ff\u4e00-\u9fff]/.test(entry[1] ?? "")));
}
