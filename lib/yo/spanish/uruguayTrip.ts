import { lstr } from "../localize";
import { tiles, wordRounds, type TapRound } from "../practice/tapRounds";
import type { YoLocalizedString } from "../types";
import { card } from "./destinationLessons";

/**
 * Uruguay trip pilot: one Yoppo Pass takes Yoppo to one real stop.
 *
 * - Travelling to a stop spends one pass, chosen by the learner.
 * - A stop is stamped once its core Spanish game is finished (tap answers,
 *   phrase tiles and word cards; no typing, no sound required).
 * - Interest activities at a stop are optional and never gate the trip.
 * - A stop already reached can be replayed without spending another pass.
 *
 * Pilot scope: the first three Montevideo stops (of five planned). Checkout is off and no price is
 * shown; passes live on this device until the shared account wallet decision
 * (welcome passes shared across languages or per destination) is made.
 */

export type InterestId = "architecture" | "music" | "history" | "food";
export type StopInterest = { id: InterestId; title: YoLocalizedString; body: YoLocalizedString; rounds: TapRound[] };
export type TripStop = {
  id: "palacio-salvo" | "mercado-del-puerto" | "teatro-solis";
  name: string;
  /** Position on the Montevideo illustration, in percent. */
  x: number; y: number;
  title: YoLocalizedString;
  goal: YoLocalizedString;
  core: TapRound[];
  interests: StopInterest[];
};
export type StopId = TripStop["id"];

export const WELCOME_PASSES = 5;
export const TRIP_STORAGE_KEY = "yopratiqo:uruguay-trip-pilot:v1";

function quiz(cue: string, prompt: YoLocalizedString, answers: [string, string, string]): TapRound {
  const [answer, ...alternatives] = answers;
  return { kind: "quiz", cue, prompt, answer, alternatives };
}

export const montevideoStops: readonly TripStop[] = [
  {
    id: "palacio-salvo", name: "Palacio Salvo", x: 78, y: 58,
    title: lstr("Rendez-vous au Palacio Salvo", "Meet at Palacio Salvo", "Encuentro en el Palacio Salvo"),
    goal: lstr("Retrouve ton amie sur la Plaza Independencia.", "Find your friend on Plaza Independencia.", "Encontrá a tu amiga en la Plaza Independencia."),
    core: [
      quiz("¿Nos vemos frente al Palacio Salvo a las cinco?",
        lstr("Où et quand est le rendez-vous ?", "Where and when are you meeting?", "¿Dónde y cuándo es el encuentro?"),
        ["Frente al Palacio Salvo, a las cinco.", "En el Mercado del Puerto, a las cinco.", "Frente al Palacio Salvo, a las siete."]),
      quiz("Ya estoy en la plaza, al lado de la estatua de Artigas. ¿Y vos?",
        lstr("Dis que tu arrives dans cinq minutes.", "Say you’ll be there in five minutes.", "Decí que llegás en cinco minutos."),
        ["Llego en cinco minutos.", "Llegué hace cinco días.", "Son las cinco."]),
      tiles(["Te espero", "en la puerta", "del Palacio Salvo."]),
      ...wordRounds([
        card("la plaza", "la place", "the square", "el espacio abierto de la ciudad"),
        card("la estatua", "la statue", "the statue", "la figura de piedra o metal"),
        card("la puerta", "la porte", "the door", "la entrada de un edificio"),
      ]),
    ],
    interests: [
      { id: "architecture", title: lstr("Architecture", "Architecture", "Arquitectura"),
        body: lstr("L’architecte italien Mario Palanti a dessiné le Palacio Salvo, inauguré en 1928 sur la Plaza Independencia.",
          "Italian architect Mario Palanti designed Palacio Salvo, which opened in 1928 on Plaza Independencia.",
          "El arquitecto italiano Mario Palanti diseñó el Palacio Salvo, inaugurado en 1928 en la Plaza Independencia."),
        rounds: [quiz("El Palacio Salvo se inauguró en 1928.",
          lstr("Dans quelle place se trouve le Palacio Salvo ?", "Which square is Palacio Salvo on?", "¿En qué plaza está el Palacio Salvo?"),
          ["En la Plaza Independencia.", "En la Plaza de Mayo.", "En la Plaza Mayor."])] },
      { id: "music", title: lstr("Musique", "Music", "Música"),
        body: lstr("Le tango « La Cumparsita » a été joué pour la première fois en 1917 au café La Giralda, à l’endroit où s’élève aujourd’hui le Palacio Salvo.",
          "The tango “La Cumparsita” was first played in 1917 at Café La Giralda, where Palacio Salvo stands today.",
          "El tango «La Cumparsita» se tocó por primera vez en 1917 en el café La Giralda, donde hoy está el Palacio Salvo."),
        rounds: [quiz("Aquí estaba el café La Giralda.",
          lstr("Quel tango y a été joué pour la première fois ?", "Which tango was first played here?", "¿Qué tango se tocó aquí por primera vez?"),
          ["La Cumparsita.", "Por una cabeza.", "Libertango."])] },
    ],
  },
  {
    id: "mercado-del-puerto", name: "Mercado del Puerto", x: 20, y: 33,
    title: lstr("Déjeuner au Mercado del Puerto", "Lunch at Mercado del Puerto", "Almuerzo en el Mercado del Puerto"),
    goal: lstr("Commande à la parrilla et paie ton repas.", "Order at the grill and pay for your meal.", "Pedí en la parrilla y pagá tu comida."),
    core: [
      quiz("Buen día, ¿qué te sirvo?",
        lstr("Commande un chivito.", "Order a chivito.", "Pedí un chivito."),
        ["Un chivito, por favor.", "La cuenta, por favor.", "Una mesa para dos."]),
      quiz("¿Y para tomar?",
        lstr("Demande une eau plate.", "Ask for still water.", "Pedí agua sin gas."),
        ["Un agua sin gas, por favor.", "Un agua con gas, por favor.", "Un café con leche, por favor."]),
      tiles(["¿Puedo pagar", "con tarjeta?"]),
      ...wordRounds([
        card("la parrilla", "le grill", "the grill", "donde se cocina la carne"),
        card("el mozo", "le serveur", "the waiter", "quien atiende las mesas"),
        card("la cuenta", "l’addition", "the bill", "el total que se paga"),
      ]),
    ],
    interests: [
      { id: "history", title: lstr("Histoire", "History", "Historia"),
        body: lstr("Le Mercado del Puerto a ouvert en 1868. Sa grande structure en fer a été fabriquée à Liverpool.",
          "Mercado del Puerto opened in 1868. Its large iron structure was made in Liverpool.",
          "El Mercado del Puerto abrió en 1868. Su gran estructura de hierro se fabricó en Liverpool."),
        rounds: [quiz("La estructura de hierro llegó por barco.",
          lstr("D’où vient la structure en fer ?", "Where does the iron structure come from?", "¿De dónde viene la estructura de hierro?"),
          ["De Liverpool.", "De Madrid.", "De Buenos Aires."])] },
      { id: "food", title: lstr("Cuisine", "Food", "Comida"),
        body: lstr("Aujourd’hui, le marché réunit surtout des parrillas, où la viande grille sur un feu de bois.",
          "Today the market is mostly parrillas, where meat is grilled over a wood fire.",
          "Hoy el mercado reúne sobre todo parrillas, donde la carne se asa a la leña."),
        rounds: [quiz("En la parrilla se cocina a la leña.",
          lstr("Qu’est-ce qu’on grille à la parrilla ?", "What is grilled at the parrilla?", "¿Qué se asa en la parrilla?"),
          ["La carne.", "El helado.", "El café."])] },
    ],
  },
  {
    id: "teatro-solis", name: "Teatro Solís", x: 61, y: 47,
    title: lstr("Soirée au Teatro Solís", "An evening at Teatro Solís", "Una noche en el Teatro Solís"),
    goal: lstr("Demande s’il reste des billets pour ce soir et retrouve ton amie à l’entrée du théâtre.",
      "Ask if there are tickets left for tonight and meet your friend at the theatre entrance.",
      "Preguntá si quedan entradas para esta noche y encontrate con tu amiga en la puerta del teatro."),
    core: [
      quiz("Nos vemos a las seis en el Solís. ¿Te queda bien?",
        lstr("Le rendez-vous est à quelle heure ?", "What time are you meeting?", "¿A qué hora se encuentran?"),
        ["A las seis.", "A las cinco.", "A las siete."]),
      quiz("Buenas tardes. ¿Qué función quieren ver?",
        lstr("Demande s’il reste des billets pour ce soir.", "Ask if there are tickets left for tonight.", "Preguntá si quedan entradas para esta noche."),
        ["¿Quedan entradas para esta noche?", "¿Cuánto cuestan las entradas?", "¿Dónde está el teatro?"]),
      tiles(["¿Nos vemos", "en la puerta", "del teatro?"]),
      ...wordRounds([
        card("la función", "la représentation", "the performance", "el espectáculo"),
        card("la entrada", "le billet de spectacle", "the show ticket", "el boleto para entrar"),
        card("la fila", "la file d’attente", "the queue", "la cola de gente"),
      ]),
    ],
    interests: [
      { id: "history", title: lstr("Histoire", "History", "Historia"),
        body: lstr("Le Teatro Solís a ouvert ses portes le 25 août 1856 avec l’opéra Ernani de Verdi, après des travaux commencés en 1842.",
          "Teatro Solís opened on 25 August 1856 with Verdi’s opera Ernani, after building work that began in 1842.",
          "El Teatro Solís se inauguró el 25 de agosto de 1856 con la ópera Ernani de Verdi, tras unas obras que comenzaron en 1842."),
        rounds: [quiz("El Teatro Solís se inauguró en 1856.",
          lstr("Avec quel opéra le théâtre a-t-il ouvert ?", "Which opera opened the theatre?", "¿Con qué ópera se inauguró el teatro?"),
          ["Con Ernani, de Verdi.", "Con La traviata, de Verdi.", "Con Carmen, de Bizet."])] },
      { id: "music", title: lstr("Musique", "Music", "Música"),
        body: lstr("Le candombe, musique des Afro-Uruguayens de Montevideo, se joue aux tambours dans les rues — on l’entend au carnaval et dans les comparsas des quartiers.",
          "Candombe, the music of Montevideo’s Afro-Uruguayan community, is played on drums in the streets — you hear it at carnival and in the neighbourhood comparsas.",
          "El candombe, música de la comunidad afrouruguaya de Montevideo, se toca con tambores en la calle: se escucha en el carnaval y en las comparsas de los barrios."),
        rounds: [quiz("En Montevideo suenan los tambores del candombe.",
          lstr("D’où vient le candombe ?", "Where does candombe come from?", "¿De dónde viene el candombe?"),
          ["De la comunidad afrouruguaya de Montevideo.", "De los salones de tango de Buenos Aires.", "De las fiestas de la vendimia de Mendoza."])] },
    ],
  },
];

/** Shown after the last pilot stop. The full beginner map keeps more Montevideo stops before Punta del Este. */
export const pilotDoneMessage = lstr(
  "Tu as terminé les trois exercices d’essai de Montevideo.",
  "You’ve finished the three Montevideo trial exercises.",
  "Terminaste los tres ejercicios de prueba de Montevideo.",
);
export const trialPassesLabel = lstr("passes d’essai sur cet appareil", "trial passes on this device", "pases de prueba en este dispositivo");

export type TripState = {
  version: 1;
  /** Welcome passes still unspent. */
  passes: number;
  /** Stops reached, with the time the pass was spent. Order = travel order. */
  visited: { stop: StopId; at: number }[];
  /** Stops whose core game is finished. */
  stamped: StopId[];
};

export const freshTrip = (): TripState => ({ version: 1, passes: WELCOME_PASSES, visited: [], stamped: [] });
const stopIds = montevideoStops.map(stop => stop.id);
const isStop = (value: unknown): value is StopId => stopIds.some(id => id === value);
export const stopById = (id: unknown) => montevideoStops.find(stop => stop.id === id);
export const hasVisited = (state: TripState, stop: StopId) => state.visited.some(v => v.stop === stop);
export const isStamped = (state: TripState, stop: StopId) => state.stamped.includes(stop);

/** The stop a learner may travel to next, or null when this map is finished. */
export function nextStop(state: TripState): TripStop | null {
  return montevideoStops.find(stop => !hasVisited(state, stop.id)) ?? null;
}

/** Why travelling to `stop` is not possible right now, or null when it is. */
export function travelBlocker(state: TripState, stop: StopId): "visited" | "order" | "unstamped" | "no_pass" | null {
  if (hasVisited(state, stop)) return "visited";
  const index = stopIds.indexOf(stop);
  if (nextStop(state)?.id !== stop) return "order";
  if (index > 0 && !isStamped(state, stopIds[index - 1])) return "unstamped";
  if (state.passes < 1) return "no_pass";
  return null;
}

/** Spend one pass to reach `stop`. Returning to a visited stop costs nothing. */
export function travel(state: TripState, stop: StopId, at: number): TripState {
  if (hasVisited(state, stop)) return state;
  const blocker = travelBlocker(state, stop);
  if (blocker) throw Error(blocker);
  return { ...state, passes: state.passes - 1, visited: [...state.visited, { stop, at }] };
}

/** Stamp a reached stop after its core game. Idempotent. */
export function stamp(state: TripState, stop: StopId): TripState {
  if (!hasVisited(state, stop)) throw Error("not_visited");
  return isStamped(state, stop) ? state : { ...state, stamped: [...state.stamped, stop] };
}

/** Parse stored state; anything inconsistent falls back to a fresh trip. */
export function parseTrip(raw: string | null): TripState {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || value.version !== 1 || !Number.isInteger(value.passes) || value.passes < 0 || value.passes > WELCOME_PASSES) return freshTrip();
    if (!Array.isArray(value.visited) || !Array.isArray(value.stamped)) return freshTrip();
    const visited = value.visited.filter((v: { stop: unknown; at: unknown }) => isStop(v?.stop) && Number.isFinite(v.at));
    const ids = visited.map((v: { stop: StopId }) => v.stop);
    if (new Set(ids).size !== ids.length || ids.some((id: StopId, i: number) => id !== stopIds[i])) return freshTrip();
    if (value.passes + visited.length !== WELCOME_PASSES) return freshTrip();
    const stamped = value.stamped.filter((id: unknown) => isStop(id) && ids.includes(id));
    return { version: 1, passes: value.passes, visited, stamped: [...new Set<StopId>(stamped)] };
  } catch {
    return freshTrip();
  }
}

export const tripPath = "/yo/langues/espagnol/voyage";
export const stopPath = (stop: StopId) => `${tripPath}/${stop}`;

export type TripHomeAction =
  | { kind: "start" }
  | { kind: "resume"; stop: TripStop }
  | { kind: "travel"; stop: TripStop; back: TripStop }
  | { kind: "done"; back: TripStop };

/** The one action the Spanish home leads with, from the learner's trip state. */
export function tripHomeAction(state: TripState): TripHomeAction {
  const last = stopById(state.visited.at(-1)?.stop);
  if (!last) return { kind: "start" };
  if (!isStamped(state, last.id)) return { kind: "resume", stop: last };
  const next = nextStop(state);
  return next ? { kind: "travel", stop: next, back: last } : { kind: "done", back: last };
}
