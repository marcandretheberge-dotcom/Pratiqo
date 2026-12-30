import type { YoLocale, YoLocalizedString } from "@/lib/yo/types";

/**
 * What a finished lesson means for a teacher preparing a class: the skill, then
 * phrases, grammar and words to build on. A place or an episode name says none of that.
 *
 * Every Spanish phrase here is one the learner met in the lesson itself
 * (tests/yo/teacherLessonNotes.test.ts looks each one up). « … » ends a phrase the learner completes.
 */
export type TeacherNote = {
  skill: YoLocalizedString;
  /** Spanish, never translated. */
  phrases: readonly string[];
  grammar?: YoLocalizedString;
  words?: readonly string[];
};

const l = (fr: string, en: string, es: string): YoLocalizedString => ({ fr, en, es });

/** The audio notebook, then the five days of the voyage. The voyage's stamp is a quiz about the city, so it has no note and is not shared. */
export const montevideoNotes: Readonly<Record<string, TeacherNote>> = {
  "palacio-salvo": {
    skill: l("Comprendre quelqu’un qui se présente et dit où il est", "Understand someone introducing themselves and saying where they are", "Entender a alguien que se presenta y dice dónde está"),
    phrases: ["Hola, buen día.", "¿Y vos, cómo te llamás?", "Estoy en la puerta…"],
    grammar: l("vos, le «\u00a0tu\u00a0» de l’Uruguay (te llamás)", "vos, the “you” used in Uruguay (te llamás)", "el vos de Uruguay (te llamás)"),
    words: ["la puerta", "la torre", "en la esquina", "la valija"],
  },
  "mercado-del-puerto": {
    skill: l("Commander à boire à un serveur", "Order a drink from a waiter", "Pedir algo de tomar al mozo"),
    phrases: ["¿Y para tomar?", "Un vaso de agua."],
    words: ["el mozo", "la barra", "la parrilla", "esa servilleta"],
  },
  "ciudad-vieja": {
    skill: l("Suivre un trajet à pied", "Follow walking directions", "Seguir un recorrido a pie"),
    phrases: ["Seguí derecho hasta la plaza.", "Sigo derecho por…"],
    grammar: l("l’impératif avec vos (seguí, mirá)", "commands with vos (seguí, mirá)", "el imperativo con vos (seguí, mirá)"),
    words: ["a pie", "el mapa", "la peatonal", "esa vidriera"],
  },
  "teatro-solis": {
    skill: l("Rejoindre quelqu’un à un point de rendez-vous", "Join someone at a meeting point", "Encontrarse con alguien en un punto acordado"),
    phrases: ["Te espero en la entrada.", "Voy para la entrada."],
    grammar: l("entrada\u00a0: l’entrée ou le billet", "entrada: the entrance or the ticket", "entrada: el lugar o el boleto"),
    words: ["dos entradas", "la boletería", "la fila", "las seis y media"],
  },
  "feria-y-rambla": {
    skill: l("Fixer un rendez-vous\u00a0: l’heure et le lieu", "Agree on a time and a place to meet", "Acordar la hora y el lugar de un encuentro"),
    phrases: ["A la una, al lado de los libros."],
    grammar: l("l’heure (a la una, a las dos) et al lado de", "times (a la una, a las dos) and al lado de", "la hora (a la una, a las dos) y al lado de"),
    words: ["la feria", "un puesto", "la bolsa", "unas peras"],
  },
  "week-1-day-1": {
    skill: l("Se présenter et dire où on attend quelqu’un", "Introduce yourself and say where you are waiting", "Presentarse y decir dónde se espera a alguien"),
    phrases: ["Me llamo…", "Soy de…", "Estoy en la puerta…", "Te espero acá."],
    grammar: l("soy de (origine), estoy en (lieu)", "soy de (origin), estoy en (place)", "soy de (origen), estoy en (lugar)"),
  },
  "week-1-day-2": {
    skill: l("Inviter quelqu’un à regarder ou à écouter", "Invite someone to look or to listen", "Invitar a alguien a mirar o a escuchar"),
    phrases: ["Mirá el museo.", "Escuchá el tambor.", "Estamos en…"],
    grammar: l("l’impératif avec vos, accent sur la dernière syllabe (mirá, escuchá)", "commands with vos, stressed on the last syllable (mirá, escuchá)", "el imperativo con vos, con acento en la última sílaba (mirá, escuchá)"),
  },
  "week-1-day-3": {
    skill: l("Demander où quelqu’un habite et s’il est libre, et faire ralentir l’échange", "Ask where someone lives and whether they are free, and slow the conversation down", "Preguntar dónde vive alguien y si tiene tiempo, y pedir que hable más despacio"),
    phrases: ["Vivo en…", "¿Dónde vivís?", "¿Tenés tiempo mañana?", "¿Podés hablar un poco más despacio?"],
    grammar: l("le présent avec vos (vivís, tenés, podés)", "the present tense with vos (vivís, tenés, podés)", "el presente con vos (vivís, tenés, podés)"),
  },
  "week-1-day-4": {
    skill: l("Demander où est un lieu et dire où on va", "Ask where a place is and say where you are going", "Preguntar dónde está un lugar y decir adónde se va"),
    phrases: ["¿Dónde está el museo?", "Voy al parque."],
    grammar: l("está en (situer), voy a (aller), a + el = al", "está en (location), voy a (movement), a + el = al", "está en (ubicación), voy a (movimiento), a + el = al"),
  },
  "week-1-day-5": {
    skill: l("Annoncer une annulation et confirmer un point de rencontre", "Say something is cancelled and confirm a meeting point", "Avisar de una cancelación y confirmar un punto de encuentro"),
    phrases: ["Mañana no hay partido.", "Nos vemos en la puerta…"],
    grammar: l("no hay, pour dire qu’il n’y a pas", "no hay, to say there isn’t any", "no hay, para decir que algo falta"),
  },
};

/** The Dominican travel modules, whose own objectives are not written in every language. */
export const dominicanNotes: Readonly<Record<string, TeacherNote>> = {
  "module-1": {
    skill: l("Saluer et reconnaître des expressions dominicaines", "Greet people and recognize Dominican expressions", "Saludar y reconocer expresiones dominicanas"),
    phrases: ["Buenos días", "Mucho gusto", "¿Qué lo qué?", "Hasta luego"],
  },
  "module-2": {
    skill: l("Prendre un taxi et s’enregistrer à l’hôtel", "Take a taxi and check in at a hotel", "Tomar un taxi y registrarse en el hotel"),
    phrases: ["¿Dónde puedo tomar un taxi?", "Tengo una reservación.", "¿A qué hora es el check-out?", "¿Me puede repetir, por favor?"],
    grammar: l("tengo, necesito et les questions avec dónde et a qué hora", "tengo, necesito and questions with dónde and a qué hora", "tengo, necesito y preguntas con dónde y a qué hora"),
  },
  "module-3": {
    skill: l("Commander un repas et payer", "Order a meal and pay", "Pedir una comida y pagar"),
    phrases: ["¿Qué me recomienda?", "¿Qué viene con…", "Sin azúcar, por favor.", "¿Me trae la cuenta, por favor?"],
    grammar: l("quiero, ¿tiene…?, con et sin", "quiero, ¿tiene…?, con and sin", "quiero, ¿tiene…?, con y sin"),
  },
  "module-4": {
    skill: l("Demander son chemin, se déplacer et raconter sa journée", "Ask for directions, get around and talk about your day", "Preguntar el camino, moverse y contar el día"),
    phrases: ["¿Cómo llego a…", "Voy para…", "Siga derecho.", "Hoy fui a…"],
    grammar: l("les indications avec usted (siga, doble) et premiers passés (fui, tomé)", "directions with usted (siga, doble) and first past forms (fui, tomé)", "indicaciones con usted (siga, doble) y primeros pasados (fui, tomé)"),
  },
  "module-5": {
    skill: l("Expliquer un problème, demander de l’aide et changer un plan", "Explain a problem, ask for help and change a plan", "Explicar un problema, pedir ayuda y cambiar un plan"),
    phrases: ["Perdí mi teléfono.", "El taxi no apareció.", "Necesito cambiar la reservación.", "No entendí la última parte."],
    grammar: l("le passé (perdí, llegué, fue), tener que et hay que", "the past (perdí, llegué, fue), tener que and hay que", "el pasado (perdí, llegué, fue), tener que y hay que"),
  },
};

const labels = {
  fr: { phrases: "Phrases\u00a0: ", grammar: "Grammaire\u00a0: ", words: "Mots\u00a0: ", quote: (text: string) => "«\u00a0" + text + "\u00a0»" },
  en: { phrases: "Phrases: ", grammar: "Grammar: ", words: "Words: ", quote: (text: string) => "“" + text + "”" },
  es: { phrases: "Frases: ", grammar: "Gramática: ", words: "Palabras: ", quote: (text: string) => "«" + text + "»" },
} satisfies Record<YoLocale, unknown>;

/** A note as shared: the skill, then one line each for phrases, grammar and words. */
export function noteLines(note: TeacherNote, locale: YoLocale): string[] {
  const label = labels[locale];
  return [
    note.skill[locale] ?? note.skill.fr,
    label.phrases + note.phrases.map(label.quote).join(" "),
    ...(note.grammar ? [label.grammar + (note.grammar[locale] ?? note.grammar.fr)] : []),
    ...(note.words ? [label.words + note.words.join(", ")] : []),
  ];
}
