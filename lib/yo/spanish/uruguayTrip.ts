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
 * Montevideo order (retained 14 December 2026): Palacio Salvo → Mercado del Puerto
 * → Teatro Solís → Feria de Tristán Narvaja → La Rambla. Ciudad Vieja is an optional
 * detour between the Mercado and the Teatro: no pass, no barrier, never required.
 *
 * Live scope: the first two stops. The other stops and the detour stay hidden
 * (MONTEVIDEO_MORE_STOPS_ENABLED), and La Rambla stays off the map until its own
 * task, visit, quiz and voice exist (MONTEVIDEO_RAMBLA_READY). Checkout is off and
 * no price is shown; passes live on this device.
 */

export type InterestId = "architecture" | "music" | "history" | "food" | "walk" | "market" | "nature";
export type StopInterest = { id: InterestId; title: YoLocalizedString; body: YoLocalizedString; rounds: TapRound[] };
/** Stops on the paid route, in map order. */
export const STOP_ORDER = ["palacio-salvo", "mercado-del-puerto", "teatro-solis", "feria-tristan-narvaja", "la-rambla"] as const;
export type CoreStopId = typeof STOP_ORDER[number];
export type DetourId = "ciudad-vieja";
export type TripStop = {
  id: CoreStopId | DetourId;
  name: string;
  /** Position on the Montevideo illustration, in percent. */
  x: number; y: number;
  title: YoLocalizedString;
  goal: YoLocalizedString;
  core: TapRound[];
  interests: StopInterest[];
  /** An optional detour: free, never gates the route, shown after `after`. */
  detour?: { after: CoreStopId };
};
export type StopId = TripStop["id"];

export const WELCOME_PASSES = 5;
/** Current save. Written only by the trip rules below. */
export const TRIP_STORAGE_KEY = "yopratiqo:montevideo-trip:v2";
/** The first pilot save. Read once to migrate, never rewritten or deleted. */
export const LEGACY_TRIP_STORAGE_KEY = "yopratiqo:uruguay-trip-pilot:v1";

function quiz(cue: string, prompt: YoLocalizedString, answers: [string, string, string], hint?: YoLocalizedString): TapRound {
  const [answer, ...alternatives] = answers;
  return hint ? { kind: "quiz", cue, prompt, answer, alternatives, hint } : { kind: "quiz", cue, prompt, answer, alternatives };
}

const pilotStops: readonly TripStop[] = [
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
];

/**
 * Montevideo places 3 and 5 from the production sheets
 * (docs/yopratiqo/audio/uruguay/LIEU-03-Ciudad-Vieja.md and LIEU-05-Feria-et-Rambla.md),
 * written as Marc-André asked on 14 December 2026. Teatro Solís (place 4) is on its
 * own branch and goes between these two. Every word, game and culture fact here comes
 * from those sheets; the stop titles and goals are new. No Valeria recording exists yet
 * for these lines, so the stop plays no recorded audio.
 *
 * Hidden: MONTEVIDEO_MORE_STOPS_ENABLED is false, so the live map keeps its two stops.
 */
export const MONTEVIDEO_MORE_STOPS_ENABLED = false;
/** La Rambla is on the route but not playable until its own game exists. */
export const MONTEVIDEO_RAMBLA_READY = false;

/** Stops 3 to 5 and the Ciudad Vieja detour, written from the place sheets, hidden. */
export const montevideoMoreStops: readonly TripStop[] = [
  {
    // Sheet: docs/yopratiqo/audio/uruguay/LIEU-04-Teatro-Solis.md (U4, agree on a place and a time).
    id: "teatro-solis", name: "Teatro Solís", x: 61, y: 47,
    title: lstr("Rendez-vous au Teatro Solís", "Meeting at Teatro Solís", "Encuentro en el Teatro Solís"),
    goal: lstr("Tu es Lucía, au guichet. Rejoins Yoppo et Ana au bon endroit.",
      "You’re Lucía, at the box office. Join Yoppo and Ana at the right place.",
      "Sos Lucía y estás en la boletería. Juntate con Yoppo y Ana en el lugar correcto."),
    core: [
      quiz("Te espero en la entrada.",
        lstr("Tu veux rejoindre le groupe. Que réponds-tu à Yoppo ?", "You want to join the group. What do you reply to Yoppo?", "Querés juntarte con el grupo. ¿Qué le contestás a Yoppo?"),
        ["Voy para la entrada.", "Me quedo en la boletería.", "Te espero en el taxi."],
        lstr("La file est l’endroit où tu es. Cherche où Yoppo t’attend.",
        "The line is where you are now. Look for where Yoppo is waiting.",
        "La fila es donde estás ahora. Fijate dónde te espera Yoppo.")),
      tiles(["Voy", "para", "la entrada."]),
      ...wordRounds([
        card("la fila", "la file d’attente", "the line", "las personas que esperan por turno"),
        card("la boletería", "le guichet", "the box office", "donde comprás entradas"),
        card("dos entradas", "deux billets", "two tickets", "dos boletos para entrar"),
      ]),
    ],
    interests: [
      // Source: Teatro Solís, información general (teatrosolis.org.uy).
      { id: "walk", title: lstr("Se repérer", "Finding your way", "Ubicarse"),
        body: lstr("La façade du Teatro Solís donne sur la rue Buenos Aires.",
          "The front of Teatro Solís faces Buenos Aires Street.",
          "El frente del Teatro Solís da a la calle Buenos Aires."),
        rounds: [quiz("El frente del Teatro Solís da a la calle Buenos Aires.",
          lstr("Sur quelle rue donne la façade du Solís ?", "Which street does the front of the Solís face?", "¿A qué calle da el frente del Solís?"),
          ["A la calle Buenos Aires.", "A la calle Sarandí.", "A la calle Tristán Narvaja."])] },
      // Source: Teatro Solís, fiche pédagogique, p. 9 (teatrosolis.org.uy).
      { id: "architecture", title: lstr("Architecture", "Architecture", "Arquitectura"),
        body: lstr("Dans la salle principale, les loges dessinent un fer à cheval autour du parterre.",
          "In the main hall, the boxes form a horseshoe around the stalls.",
          "En la sala principal, los palcos forman una herradura alrededor de la platea."),
        rounds: [quiz("En la sala principal, los palcos forman una herradura alrededor de la platea.",
          lstr("Quelle forme dessinent les loges ?", "What shape do the boxes form?", "¿Qué forma dibujan los palcos?"),
          ["Una herradura.", "Un círculo completo.", "Una línea recta."])] },
    ],
  },
  {
    id: "feria-tristan-narvaja", name: "Feria de Tristán Narvaja", x: 86, y: 28,
    title: lstr("Dimanche à la feria", "Sunday at the market", "Domingo en la feria"),
    goal: lstr("Note le lieu et l’heure du rendez-vous avant d’aller à la rambla.",
      "Note the meeting place and time before going to the waterfront.",
      "Anotá el lugar y la hora del encuentro antes de ir a la rambla."),
    core: [
      quiz("A la una, al lado de los libros.",
        lstr("Quel rendez-vous notes-tu avant de partir pour la rambla ?",
            "Which meeting details do you note before you go to the waterfront?",
            "¿Qué encuentro anotás antes de ir a la rambla?"),
        ["A la una, al lado de los libros.", "A la una, en la rambla.", "A las dos, al lado de los libros."],
        lstr("Un choix a la bonne heure, un autre a le bon lieu. Il te faut les deux.",
        "One choice has the right time, another the right place. You need both.",
        "Una opción tiene la hora correcta y otra el lugar correcto. Buscá las dos cosas juntas.")),
      tiles(["A la una,", "al lado", "de los libros."]),
      ...wordRounds([
        card("la feria", "le marché de rue", "the street market", "el mercado con puestos en la calle"),
        card("un puesto", "un étal", "a stall", "un lugar donde alguien vende cosas"),
        card("un libro usado", "un livre d’occasion", "a second-hand book", "un libro de segunda mano, no uno nuevo"),
      ]),
    ],
    interests: [
      // Source: Descubrí Montevideo, Feria de Tristán Narvaja.
      { id: "market", title: lstr("Marché", "Market", "Feria"),
        body: lstr("La foire de Tristán Narvaja s’installe le dimanche.",
          "The Tristán Narvaja street market sets up on Sundays.",
          "La feria de Tristán Narvaja se arma los domingos."),
        rounds: [quiz("La feria de Tristán Narvaja se arma los domingos.",
          lstr("Quel jour la foire de Tristán Narvaja s’installe-t-elle ?", "On which day does the Tristán Narvaja market set up?", "¿Qué día se arma la feria de Tristán Narvaja?"),
          ["Los domingos.", "Los viernes.", "Los sábados."])] },
    ],
  },
  {
    // Sheet: LIEU-05. Its culture fact is written; its own task, visit, quiz and voice are not yet.
    id: "la-rambla", name: "La Rambla", x: 50, y: 86,
    title: lstr("Sur la rambla", "On the waterfront", "En la rambla"),
    goal: lstr("Rejoins Ana sur la rambla, face au Río de la Plata.", "Meet Ana on the waterfront, facing the Río de la Plata.", "Encontrate con Ana en la rambla, frente al Río de la Plata."),
    core: [],
    interests: [
      // Source: Intendencia de Montevideo, Rambla.
      { id: "nature", title: lstr("Nature", "Nature", "Naturaleza"),
        body: lstr("La rambla de Montevideo longe le Río de la Plata.",
          "Montevideo’s waterfront promenade runs along the Río de la Plata.",
          "La rambla de Montevideo bordea el Río de la Plata."),
        rounds: [quiz("La rambla de Montevideo bordea el Río de la Plata.",
          lstr("Quel plan d’eau vois-tu depuis la rambla de Montevideo ?", "What body of water do you see from Montevideo’s waterfront?", "¿Qué agua ves desde la rambla de Montevideo?"),
          ["El Río de la Plata.", "El río Santa Lucía.", "El lago Merín."])] },
    ],
  },
];

/** Optional detours: free and never required. Ciudad Vieja sits between the Mercado and the Teatro. */
export const montevideoDetourStops: readonly TripStop[] = [
  {
    id: "ciudad-vieja", name: "Ciudad Vieja", x: 48, y: 46, detour: { after: "mercado-del-puerto" },
    title: lstr("À pied dans la Ciudad Vieja", "On foot in Ciudad Vieja", "A pie por la Ciudad Vieja"),
    goal: lstr("Suis les indications de Yoppo jusqu’à la Plaza Matriz.", "Follow Yoppo’s directions to Plaza Matriz.", "Seguí las indicaciones de Yoppo hasta la Plaza Matriz."),
    core: [
      quiz("Seguí derecho hasta la plaza.",
        lstr("Yoppo t’attend à la Plaza Matriz. Quel trajet suis-tu ?", "Yoppo is waiting at Plaza Matriz. Which way do you go?", "Yoppo te espera en la Plaza Matriz. ¿Por dónde vas?"),
        ["Sigo derecho por Sarandí.", "Vuelvo al taxi.", "Doblo en la esquina."],
        lstr("Tu es déjà dans la bonne rue. Écoute si Yoppo te dit de tourner.",
        "You’re already on the right street. Listen for whether Yoppo tells you to turn.",
        "La calle ya es la correcta. Escuchá la dirección que te da Yoppo.")),
      tiles(["Sigo", "derecho", "por Sarandí."]),
      ...wordRounds([
        card("la peatonal", "la rue piétonne", "the pedestrian street", "la calle para caminar"),
        card("el mapa", "le plan", "the map", "el dibujo que muestra calles y plazas"),
        card("a pie", "à pied", "on foot", "caminando"),
      ]),
    ],
    interests: [
      // Source: Guía turística de Montevideo, Ciudad Vieja (descubrimontevideo.uy, 2024, p. 12).
      { id: "history", title: lstr("Histoire", "History", "Historia"),
        body: lstr("La porte de la citadelle marque l’entrée de la promenade dans la vieille ville.",
          "The Citadel Gate marks the start of the walk into the old town.",
          "La Puerta de la Ciudadela marca la entrada al paseo por la Ciudad Vieja."),
        rounds: [quiz("La Puerta de la Ciudadela marca la entrada al paseo por la Ciudad Vieja.",
          lstr("Quelle porte marque le début de la promenade ?", "Which gate marks the start of the walk?", "¿Qué puerta marca la entrada al paseo?"),
          ["La Puerta de la Ciudadela.", "La puerta del teatro.", "La puerta del mercado."])] },
      // Source: Descubrí Montevideo, Peatonal Sarandí.
      { id: "walk", title: lstr("Promenade", "Walk", "Paseo"),
        body: lstr("La rue piétonne Sarandí relie la Plaza Independencia à la Plaza Matriz.",
          "The pedestrian street Sarandí connects Plaza Independencia and Plaza Matriz.",
          "La peatonal Sarandí une la Plaza Independencia con la Plaza Matriz."),
        rounds: [quiz("La peatonal Sarandí une la Plaza Independencia con la Plaza Matriz.",
          lstr("En partant de la Plaza Independencia, sur quelle place arrives-tu par Sarandí ?",
            "Starting at Plaza Independencia, which square do you reach along Sarandí?",
            "Desde la Plaza Independencia, ¿a qué plaza llegás por Sarandí?"),
          ["A la Plaza Matriz.", "A la Plaza Zabala.", "A la Plaza Independencia."])] },
    ],
  },
];

/** The live route: the two pilot stops, then stops 3 to 5 once turned on (La Rambla only once ready). */
export const montevideoStops: readonly TripStop[] = MONTEVIDEO_MORE_STOPS_ENABLED
  ? [...pilotStops, ...montevideoMoreStops.filter(stop => stop.id !== "la-rambla" || MONTEVIDEO_RAMBLA_READY)]
  : pilotStops;
/** Detours shown on the live map (none while the extra stops are hidden). */
export const montevideoDetours: readonly TripStop[] = MONTEVIDEO_MORE_STOPS_ENABLED ? montevideoDetourStops : [];

/** Shown after the last pilot stop. The full beginner map keeps more Montevideo stops before Punta del Este. */
export const pilotDoneMessage = MONTEVIDEO_MORE_STOPS_ENABLED
  ? lstr("Tu as terminé les escales du pilote de Montevideo.", "You’ve finished the stops of the Montevideo pilot.", "Terminaste las escalas del piloto de Montevideo.")
  : lstr(
    "Tu as terminé les deux arrêts du pilote de Montevideo.",
    "You’ve finished both stops of the Montevideo pilot.",
    "Terminaste las dos escalas del piloto de Montevideo.",
  );
export const trialPassesLabel = lstr("passes d’essai sur cet appareil", "trial passes on this device", "pases de prueba en este dispositivo");

export type TripState = {
  version: 2;
  /** Welcome passes still unspent. */
  passes: number;
  /** Route stops reached, with the time the pass was spent. Order = map order. */
  visited: { stop: CoreStopId; at: number }[];
  /** Route stops whose core game is finished. */
  stamped: CoreStopId[];
  /** Free detours opened, and whether their game was finished. */
  detours: { stop: DetourId; at: number; done: boolean }[];
  /**
   * Passes spent in the first pilot save on a place that is now a free detour.
   * They stay spent: a migration never credits a pass back.
   */
  legacyPasses: number;
  /** Set when this save was built once from the first pilot save. */
  migratedFrom?: "v1";
};

export const freshTrip = (): TripState => ({ version: 2, passes: WELCOME_PASSES, visited: [], stamped: [], detours: [], legacyPasses: 0 });
const DETOUR_IDS: readonly DetourId[] = ["ciudad-vieja"];
const isCore = (value: unknown): value is CoreStopId => STOP_ORDER.some(id => id === value);
const isDetour = (value: unknown): value is DetourId => DETOUR_IDS.some(id => id === value);
const stopIds = montevideoStops.map(stop => stop.id);
export const stopById = (id: unknown) => montevideoStops.find(stop => stop.id === id) ?? montevideoDetours.find(stop => stop.id === id);
export const isDetourStop = (stop: StopId): stop is DetourId => isDetour(stop);
export const hasVisited = (state: TripState, stop: StopId) =>
  isDetour(stop) ? state.detours.some(d => d.stop === stop) : state.visited.some(v => v.stop === stop);
export const isStamped = (state: TripState, stop: StopId) =>
  isDetour(stop) ? state.detours.some(d => d.stop === stop && d.done) : state.stamped.includes(stop);

/** The stop a learner may travel to next, or null when this map is finished. */
export function nextStop(state: TripState): TripStop | null {
  return montevideoStops.find(stop => !hasVisited(state, stop.id)) ?? null;
}

/** Why travelling to `stop` is not possible right now, or null when it is. A detour is never blocked. */
export function travelBlocker(state: TripState, stop: StopId): "visited" | "order" | "unstamped" | "no_pass" | null {
  if (hasVisited(state, stop)) return "visited";
  if (isDetour(stop)) return null;
  const index = stopIds.indexOf(stop);
  if (nextStop(state)?.id !== stop) return "order";
  if (index > 0 && !isStamped(state, stopIds[index - 1])) return "unstamped";
  if (state.passes < 1) return "no_pass";
  return null;
}

/** Spend one pass to reach a route stop; a detour is free. Returning anywhere costs nothing. */
export function travel(state: TripState, stop: StopId, at: number): TripState {
  if (hasVisited(state, stop)) return state;
  if (isDetour(stop)) return { ...state, detours: [...state.detours, { stop, at, done: false }] };
  const blocker = travelBlocker(state, stop);
  if (blocker) throw Error(blocker);
  return { ...state, passes: state.passes - 1, visited: [...state.visited, { stop, at }] };
}

/** Stamp a reached stop (or finish a detour) after its core game. Idempotent. */
export function stamp(state: TripState, stop: StopId): TripState {
  if (!hasVisited(state, stop)) throw Error("not_visited");
  if (isStamped(state, stop)) return state;
  if (isDetour(stop)) return { ...state, detours: state.detours.map(d => d.stop === stop ? { ...d, done: true } : d) };
  return { ...state, stamped: [...state.stamped, stop] };
}

/* ---------- Saves: read, verify, migrate once ---------- */

export type TripRead =
  | { kind: "ok"; trip: TripState; /** Built from the first pilot save and not written yet. */ migrated: boolean }
  /**
   * The save exists but cannot be trusted as is (unreadable, inconsistent, or an
   * old order that maps to two places). Show "checking", keep the stored bytes,
   * spend nothing and write nothing.
   */
  | { kind: "verification" };

const isAt = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isPassCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= WELCOME_PASSES;

function parseCurrent(raw: string): TripState | null {
  try {
    const v = JSON.parse(raw);
    if (!v || v.version !== 2 || !isPassCount(v.passes) || !isPassCount(v.legacyPasses)) return null;
    if (!Array.isArray(v.visited) || !Array.isArray(v.stamped) || !Array.isArray(v.detours)) return null;
    if (!v.visited.every((e: { stop: unknown; at: unknown }) => isCore(e?.stop) && isAt(e.at))) return null;
    const ids: CoreStopId[] = v.visited.map((e: { stop: CoreStopId }) => e.stop);
    if (ids.some((id, i) => id !== STOP_ORDER[i])) return null;
    if (v.passes + ids.length + v.legacyPasses !== WELCOME_PASSES) return null;
    if (!v.stamped.every((id: unknown) => isCore(id) && ids.includes(id)) || new Set(v.stamped).size !== v.stamped.length) return null;
    if (!v.detours.every((d: { stop: unknown; at: unknown; done: unknown }) => isDetour(d?.stop) && isAt(d.at) && typeof d.done === "boolean")) return null;
    if (new Set(v.detours.map((d: { stop: DetourId }) => d.stop)).size !== v.detours.length) return null;
    if (v.migratedFrom !== undefined && v.migratedFrom !== "v1") return null;
    return {
      version: 2, passes: v.passes, legacyPasses: v.legacyPasses,
      visited: v.visited.map((e: { stop: CoreStopId; at: number }) => ({ stop: e.stop, at: e.at })),
      stamped: [...v.stamped],
      detours: v.detours.map((d: { stop: DetourId; at: number; done: boolean }) => ({ stop: d.stop, at: d.at, done: d.done })),
      ...(v.migratedFrom ? { migratedFrom: "v1" as const } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * The orders a first pilot save can hold: the live pilot (main), the Teatro Solís
 * branch (#557) and the first draft of places 3 and 5 (#568).
 */
const V1_ORDERS: readonly (readonly string[])[] = [
  ["palacio-salvo", "mercado-del-puerto"],
  ["palacio-salvo", "mercado-del-puerto", "teatro-solis"],
  ["palacio-salvo", "mercado-del-puerto", "ciudad-vieja", "feria-rambla"],
];

/**
 * Build the current save from a first pilot save, once. Every place keeps its id,
 * its time and its stamp; a pass spent on Ciudad Vieja (now a free detour) stays
 * spent. The old combined "feria-rambla" stop maps to two places, so it is never
 * guessed: that save waits in "verification".
 */
function migrateV1(raw: string): TripState | null {
  try {
    const v = JSON.parse(raw);
    if (!v || v.version !== 1 || !isPassCount(v.passes) || !Array.isArray(v.visited) || !Array.isArray(v.stamped)) return null;
    if (!v.visited.every((e: { stop: unknown; at: unknown }) => typeof e?.stop === "string" && isAt(e.at))) return null;
    const ids: string[] = v.visited.map((e: { stop: string }) => e.stop);
    if (!V1_ORDERS.some(order => ids.every((id, i) => id === order[i]))) return null;
    if (v.passes + ids.length !== WELCOME_PASSES) return null;
    if (!v.stamped.every((id: unknown) => typeof id === "string" && ids.includes(id))) return null;
    if (ids.includes("feria-rambla")) return null;
    const stamped = new Set<string>(v.stamped);
    const trip = freshTrip();
    for (const entry of v.visited as { stop: string; at: number }[]) {
      if (isCore(entry.stop)) {
        trip.visited.push({ stop: entry.stop, at: entry.at });
        if (stamped.has(entry.stop)) trip.stamped.push(entry.stop);
      } else if (isDetour(entry.stop)) {
        trip.detours.push({ stop: entry.stop, at: entry.at, done: stamped.has(entry.stop) });
        trip.legacyPasses += 1;
      }
    }
    trip.passes = v.passes;
    return { ...trip, migratedFrom: "v1" };
  } catch {
    return null;
  }
}

/**
 * Read the trip from both keys. The current save wins whenever it exists, so a
 * migration happens at most once; the first pilot save is only read, never
 * rewritten. A migration not yet written is rebuilt identically on the next read.
 */
export function readTrip(current: string | null, legacy: string | null): TripRead {
  if (current !== null) {
    const trip = parseCurrent(current);
    return trip ? { kind: "ok", trip, migrated: false } : { kind: "verification" };
  }
  if (legacy === null) return { kind: "ok", trip: freshTrip(), migrated: false };
  const trip = migrateV1(legacy);
  return trip ? { kind: "ok", trip, migrated: true } : { kind: "verification" };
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
  // The last route stop on the live map; detours and hidden stops never lead.
  const last = [...state.visited].reverse().map(v => montevideoStops.find(stop => stop.id === v.stop)).find(Boolean);
  if (!last) return { kind: "start" };
  if (!isStamped(state, last.id)) return { kind: "resume", stop: last };
  const next = nextStop(state);
  return next ? { kind: "travel", stop: next, back: last } : { kind: "done", back: last };
}
