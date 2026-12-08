import { lstr } from "../localize";
import { tiles, wordRounds } from "../practice/tapRounds";
import { card, type DestinationLesson } from "./destinationLessons";
import { mapPath } from "./destinations";

export const feriaFocuses = ["grammaire", "vocabulaire", "voyage"] as const;
export type FeriaFocus = typeof feriaFocuses[number];
export const feriaTitles = {
  grammaire: lstr("Grammaire · le voseo", "Grammar · voseo", "Gramática · el voseo"),
  vocabulaire: lstr("Vocabulaire du marché", "Market vocabulary", "Vocabulario de la feria"),
  voyage: lstr("Expressions de voyage", "Travel expressions", "Expresiones de viaje"),
};
const verb = lstr("Choisis la forme de vos.", "Choose the vos form.", "Elegí la forma de vos.");
export const feriaLessons: Record<FeriaFocus, DestinationLesson> = {
  grammaire: {
    title: feriaTitles.grammaire,
    rounds: [
      { kind: "quiz", cue: "¿Vos ___ tomates para salsa?", prompt: verb, answer: "tenés", alternatives: ["tienes", "tiene"] },
      { kind: "quiz", cue: "¿Me ___ guardar un kilo?", prompt: verb, answer: "podés", alternatives: ["puedes", "puede"] },
      tiles(["¿Me podés", "guardar", "un kilo?"]),
    ],
  },
  vocabulaire: {
    title: feriaTitles.vocabulaire,
    rounds: [
      ...wordRounds([
        card("el cajón", "la caisse de fruits", "the fruit crate", "la caja grande para la fruta"),
        card("el puesto", "le kiosque du marché", "the market stall", "el lugar de venta en la feria"),
        card("las peras maduras", "les poires mûres", "the ripe pears", "las peras listas para comer"),
        card("el vuelto", "la monnaie qu’on te remet", "the change you get back", "el dinero que te devuelven al pagar"),
      ]),
      { kind: "quiz", cue: "Pagás con doscientos pesos. El kilo cuesta ciento ochenta.", prompt: lstr("Que représentent les vingt pesos qu’on te remet ?", "What are the twenty pesos you get back?", "¿Cómo llamás a esos veinte pesos que te devuelven?"), answer: "el vuelto", alternatives: ["el puesto", "el cajón"] },
    ],
  },
  voyage: {
    title: feriaTitles.voyage,
    rounds: [
      { kind: "quiz", cue: "Hoy no me anda el lector de tarjetas.", prompt: lstr("Tu as seulement ta carte. Comment demandes-tu où retirer de l’argent ?", "You only have a card. How do you ask where to get cash?", "Solo tenés tarjeta. ¿Cómo preguntás dónde sacar efectivo?"), answer: "¿Sabés si hay un cajero cerca?", alternatives: ["¿Cuánto sale el kilo?", "¿A qué hora abrís?"] },
      tiles(["¿Me guardás", "la bolsa", "hasta que vuelva?"]),
      { kind: "quiz", cue: "Sí, te la guardo hasta el mediodía.", prompt: lstr("Que te promet la marchande ?", "What does the vendor agree to do?", "¿Qué se compromete a hacer la feriante?"), answer: "Reservar la compra hasta las doce.", alternatives: ["Devolver el dinero enseguida.", "Llevar la bolsa al cajero."] },
    ],
  },
};
export function feriaPath(focus: FeriaFocus) {
  return mapPath("uruguay") + "/feria/" + focus;
}
