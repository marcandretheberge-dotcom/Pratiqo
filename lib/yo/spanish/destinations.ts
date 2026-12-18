import { lstr } from "../localize";

export const spanishHub = "/yo/langues/espagnol";
export const levels = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type SpanishLevel = typeof levels[number];
export const levelNames = {
  A1: lstr("Débutant", "Beginner", "Inicial"),
  A2: lstr("Élémentaire", "Elementary", "Elemental"),
  B1: lstr("Intermédiaire", "Intermediate", "Intermedio"),
  B2: lstr("Intermédiaire avancé", "Upper intermediate", "Intermedio alto"),
  C1: lstr("Avancé", "Advanced", "Avanzado"),
  C2: lstr("Maîtrise", "Proficient", "Dominio"),
};
export function isLevel(value: unknown): value is SpanishLevel {
  return levels.some(level => level === value);
}
export const destinations = {
  uruguay: {
    name: lstr("Aventure rioplatense", "Río de la Plata adventure", "Aventura rioplatense"),
    city: "Montevideo",
    cover: "/images/yo/montevideo/carte-illustree.webp",
    map: "/images/yo/montevideo/carte-illustree.webp",
    alt: lstr("Vue illustrée de la Ciudad Vieja entre le port et la rambla de Montevideo.", "Illustrated view of Ciudad Vieja between the harbour and Montevideo’s rambla.", "Vista ilustrada de la Ciudad Vieja entre el puerto y la rambla de Montevideo."),
    places: [
      { name: "Mercado del Puerto", x: 20, y: 33, detail: lstr("Au marché, commande quelque chose à la parrilla.", "Order something from the grill at the market.", "Pedí algo a la parrilla en el mercado.") },
      { name: "Teatro Solís", x: 61, y: 47, detail: lstr("Au théâtre, demande s’il reste des billets.", "Ask at the theatre if there are tickets left.", "Preguntá en el teatro si quedan entradas.") },
      { name: "Plaza Independencia", x: 78, y: 58, detail: lstr("Donne rendez-vous sur la place, près du Palacio Salvo.", "Arrange to meet in the square near Palacio Salvo.", "Arreglá un encuentro en la plaza, cerca del Palacio Salvo.") },
    ],
  },
  "republique-dominicaine": {
    name: lstr("République dominicaine", "Dominican Republic", "República Dominicana"),
    city: "Santo Domingo",
    cover: "/images/yo/voyage/do/hero-dominican-republic.webp",
    map: "/images/yo/voyage/do/map-dominican-republic.webp",
    alt: lstr("Carte de la République dominicaine avec Santo Domingo, Puerto Plata et Punta Cana.", "Map of the Dominican Republic with Santo Domingo, Puerto Plata and Punta Cana.", "Mapa de la República Dominicana con Santo Domingo, Puerto Plata y Punta Cana."),
    places: [
      { name: "Santo Domingo", x: 55, y: 56, detail: lstr("Dans la Zona Colonial, demande ton chemin à pied.", "Ask for walking directions in the Zona Colonial.", "Pide indicaciones para caminar por la Zona Colonial.") },
      { name: "Puerto Plata", x: 38, y: 12, detail: lstr("Sur la côte nord, renseigne-toi sur une excursion.", "Ask about an excursion on the north coast.", "Pregunta por una excursión en la costa norte.") },
      { name: "Punta Cana", x: 86, y: 49, detail: lstr("À l’arrivée, confirme ton trajet jusqu’à l’hôtel.", "Confirm your ride to the hotel on arrival.", "Al llegar, confirma tu traslado al hotel.") },
    ],
  },
} as const;
export type Destination = keyof typeof destinations;
export const destinationIds: readonly Destination[] = ["uruguay", "republique-dominicaine"];
export function isDestination(value: string): value is Destination {
  return destinationIds.some(id => id === value);
}
export function mapPath(id: Destination, level?: SpanishLevel) {
  return spanishHub + "/cours/" + id + (level ? "?niveau=" + level : "");
}

/** Position of a destination mini-lesson in its city (1–6). Shown instead of a CEFR label. */
export function postcardNumber(level: SpanishLevel): number {
  return levels.indexOf(level) + 1;
}

/** In-game encouragements in each destination's own Spanish (shown after three first-try answers). */
export const destinationCheers: Record<Destination, string[]> = {
  uruguay: ["¡Bárbaro!", "¡Bien ahí!", "¡Muy bien!"],
  "republique-dominicaine": ["¡Qué chévere!", "¡Excelente!", "¡Muy bien!"],
};
