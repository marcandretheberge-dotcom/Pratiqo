import type { YoLocalizedString } from "@/lib/yo/types";
import type { Goal, SharedPractice } from "./practiceChoices";

/**
 * A two-minute role-play to open the class, chosen from what the learner ticked. Written in advance and
 * chosen when the teacher's page is shown: nothing more is stored, and no place name is needed to play it.
 */
type Scene = { phrases: readonly string[]; play: YoLocalizedString };
const l = (fr: string, en: string, es: string): YoLocalizedString => ({ fr, en, es });

/** By the expressions they make useful. Spanish only: other courses use the general activities below. */
export const SCENES: readonly Scene[] = [
  {
    phrases: ["¿Dónde estás?", "Ya voy.", "Estoy en…", "Estamos en…", "Estoy en la puerta del…", "Estoy en la puerta…", "Estoy en la puerta.", "Te espero acá.", "Te espero en la entrada.", "Voy para la entrada.",
      "Nos vemos en la puerta…", "la puerta", "la torre", "la estatua", "estatua", "la valija", "En la esquina", "En el centro", "las columnas", "dos entradas", "la fila", "la boletería"],
    play: l(
      "Vous avez rendez-vous, mais tu attends à une autre entrée. Laisse l’élève te poser des questions pour te retrouver, puis change le lieu du rendez-vous.",
      "You are meeting up, but you are waiting at another entrance. Let the learner ask you questions to find you, then change the meeting place.",
      "Han quedado, pero tú esperas en otra entrada. Deja que el estudiante te haga preguntas para encontrarte y luego cambia el lugar de la cita.",
    ),
  },
  {
    phrases: ["Hola, buen día.", "Buenos días", "Mucho gusto", "¿Qué lo qué?", "Hasta luego", "¿Y vos, cómo te llamás?", "¿Cómo te llamás?", "Me llamo…", "Me llamo… Soy de…", "Soy de…", "¿Sos de…?", "Mi apellido es…",
      "Se escribe con…", "¿Puede escribirlo?", "¿Dónde vivís?", "Vivo en…", "¿Vivís…?"],
    play: l(
      "Vous vous rencontrez pour la première fois. Présente-toi, puis comprends mal une réponse : laisse l’élève la répéter ou l’épeler.",
      "You are meeting for the first time. Introduce yourself, then misunderstand one answer: let the learner repeat it or spell it.",
      "Se conocen por primera vez. Preséntate y luego entiende mal una respuesta: deja que el estudiante la repita o la deletree.",
    ),
  },
  {
    phrases: ["¿Y para tomar?", "Un vaso de agua.", "un vaso de agua", "la parrilla", "la barra", "el mozo", "el humo", "esa servilleta", "¿Qué me recomienda?", "¿Qué viene con…", "Sin azúcar, por favor.", "¿Me trae la cuenta, por favor?"],
    play: l(
      "Tu sers à table. Prends la commande, puis annonce qu’il ne reste plus ce que l’élève a choisi.",
      "You are waiting tables. Take the order, then say that what the learner chose has run out.",
      "Atiendes una mesa. Toma el pedido y luego di que ya no queda lo que eligió el estudiante.",
    ),
  },
  {
    phrases: ["Seguí derecho hasta la plaza.", "Sigo derecho por…", "Siga derecho.", "¿Cómo llego a…", "Voy para…", "¿Dónde está el museo?", "Voy al parque.", "el arco", "la peatonal", "el mapa", "a pie", "los mates", "esa vidriera"],
    play: l(
      "L’élève t’arrête dans la rue pour demander son chemin. Donne deux indications, et demande-lui de les répéter avant de partir.",
      "The learner stops you in the street to ask the way. Give two directions, and ask for them to be repeated before setting off.",
      "El estudiante te para en la calle para preguntar el camino. Da dos indicaciones y pide que las repita antes de irse.",
    ),
  },
  {
    phrases: ["A la una, al lado de los libros.", "¿Tenés tiempo hoy?", "¿Tenés tiempo mañana?", "Mañana no hay partido.", "Mirá el museo.", "Escuchá el tambor.", "mi reloj", "las seis y media", "la brisa"],
    play: l(
      "L’élève t’invite à sortir. Tu n’es pas libre à la première heure proposée : trouvez ensemble une autre heure et un lieu.",
      "The learner invites you out. You are not free at the first time suggested: agree on another time and a place.",
      "El estudiante te invita a salir. No puedes a la primera hora que propone: busquen juntos otra hora y un lugar.",
    ),
  },
  {
    phrases: ["la feria", "un puesto", "un libro usado", "unas peras", "la bolsa"],
    play: l(
      "Tu tiens un stand au marché. L’élève veut acheter deux choses : fais-lui demander le prix, et propose autre chose.",
      "You run a market stall. The learner wants to buy two things: get them to ask for the price, and suggest something else.",
      "Tienes un puesto en el mercado. El estudiante quiere comprar dos cosas: haz que pregunte el precio y ofrécele algo más.",
    ),
  },
  {
    phrases: ["¿Podés repetir?", "¿Podés hablar un poco más despacio?", "¿Me puede repetir, por favor?", "No entendí la última parte."],
    play: l(
      "Raconte ta matinée à vitesse normale. Ralentis ou répète seulement quand l’élève te le demande.",
      "Talk about your morning at normal speed. Slow down or repeat only when the learner asks you to.",
      "Cuenta tu mañana a velocidad normal. Habla más despacio o repite solo cuando el estudiante te lo pida.",
    ),
  },
  {
    phrases: ["¿Dónde puedo tomar un taxi?", "Tengo una reservación.", "¿A qué hora es el check-out?", "Necesito cambiar la reservación."],
    play: l(
      "Tu es à la réception d’un hôtel et tu ne trouves pas la réservation. Laisse l’élève expliquer la situation et poser ses questions.",
      "You work at a hotel reception and cannot find the booking. Let the learner explain the situation and ask questions.",
      "Trabajas en la recepción de un hotel y no encuentras la reserva. Deja que el estudiante explique la situación y haga preguntas.",
    ),
  },
  {
    phrases: ["Perdí mi teléfono.", "El taxi no apareció."],
    play: l(
      "L’élève vient te demander de l’aide. Pose des questions simples pour comprendre le problème, puis propose une solution.",
      "The learner comes to you for help. Ask simple questions to understand the problem, then suggest a solution.",
      "El estudiante viene a pedirte ayuda. Haz preguntas sencillas para entender el problema y luego propón una solución.",
    ),
  },
  {
    phrases: ["Hoy fui a…"],
    play: l(
      "Racontez-vous votre journée, une chose à la fois. Après chaque phrase, l’autre pose une question.",
      "Tell each other about your day, one thing at a time. After each sentence, the other person asks a question.",
      "Cuéntense el día, una cosa a la vez. Después de cada frase, la otra persona hace una pregunta.",
    ),
  },
];

/** When no scene fits: other languages, or goals alone. */
export const GENERAL = {
  phrases: l(
    "Imagine une situation où ces expressions servent vraiment. Joue l’autre personne, et laisse l’élève commencer.",
    "Think of a situation where these expressions are really needed. Play the other person, and let the learner start.",
    "Imagina una situación en la que estas expresiones hagan falta de verdad. Haz de la otra persona y deja que empiece el estudiante.",
  ),
  lessons: l(
    "Demande à l’élève laquelle de ces leçons reprendre, et jouez-en la situation ensemble.",
    "Ask the learner which of these lessons to come back to, and act out its situation together.",
    "Pregunta al estudiante qué lección quiere retomar y representen juntos la situación.",
  ),
  goals: l(
    "Parlez de vos projets pour la fin de semaine. Réponds et pose des questions comme dans une vraie conversation.",
    "Talk about your plans for the weekend. Answer and ask questions as in a real conversation.",
    "Hablen de sus planes para el fin de semana. Responde y haz preguntas como en una conversación real.",
  ),
};

/** How to play it, for each goal the learner ticked. */
export const WAYS: Readonly<Record<Goal, YoLocalizedString>> = {
  understand_fast_speech: l(
    "Parle à vitesse normale dès le début. Répète plus lentement seulement si l’élève le demande.",
    "Speak at normal speed from the start. Repeat more slowly only if the learner asks.",
    "Habla a velocidad normal desde el principio. Repite más despacio solo si el estudiante lo pide.",
  ),
  speak_with_confidence: l(
    "Laisse l’élève mener l’échange, et garde les corrections pour la fin.",
    "Let the learner lead the exchange, and keep corrections for the end.",
    "Deja que el estudiante lleve la conversación y guarda las correcciones para el final.",
  ),
  pronounce_better: l(
    "Note deux mots à mieux prononcer, et reprenez-les ensemble à la fin.",
    "Note two words to pronounce better, and go over them together at the end.",
    "Anota dos palabras que se puedan pronunciar mejor y repásenlas juntos al final.",
  ),
  find_my_words: l(
    "Quand un mot manque, aide avec une définition ou un geste avant de le donner.",
    "When a word is missing, help with a definition or a gesture before giving it.",
    "Cuando falte una palabra, ayuda con una definición o un gesto antes de decirla.",
  ),
  build_sentences: l(
    "À la fin, reprenez une phrase de l’élève et dites-la ensemble de deux autres façons.",
    "At the end, take one of the learner’s sentences and say it together in two other ways.",
    "Al final, tomen una frase del estudiante y díganla juntos de otras dos maneras.",
  ),
};

/** The scene that uses the most of what was chosen, then how to play it. Null when nothing was chosen. */
export function openingActivity({ goals, phrases, modules }: SharedPractice): { play: YoLocalizedString; ways: YoLocalizedString[] } | null {
  const ways = goals.slice(0, 2).map(goal => WAYS[goal]);
  // A lesson lists its own phrases between quotation marks (teacherLessonNotes.ts).
  const uses = (scene: Scene) => scene.phrases.filter(phrase => phrases.length ? phrases.includes(phrase)
    : modules.some(lesson => ["«\u00a0" + phrase + "\u00a0»", "“" + phrase + "”", "«" + phrase + "»"].some(quoted => lesson.includes(quoted)))).length;
  const best = SCENES.reduce<{ scene: Scene | null; count: number }>((found, scene) => uses(scene) > found.count ? { scene, count: uses(scene) } : found, { scene: null, count: 0 });
  if (best.scene) return { play: best.scene.play, ways };
  const kind = phrases.length ? "phrases" : modules.length ? "lessons" : goals.length ? "goals" : null;
  return kind && { play: GENERAL[kind], ways };
}
