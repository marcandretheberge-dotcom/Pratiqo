import { lstr } from "../localize";
import type { DestinationLesson } from "./destinationLessons";
import { mapPath } from "./destinations";

export const feriaFocuses = ["grammaire", "vocabulaire", "voyage"] as const;
export type FeriaFocus = typeof feriaFocuses[number];

export const feriaTitles = {
  grammaire: lstr("Grammaire · le voseo", "Grammar · voseo", "Gramática · el voseo"),
  vocabulaire: lstr("Vocabulaire du marché", "Market vocabulary", "Vocabulario de la feria"),
  voyage: lstr("Expressions de voyage", "Travel expressions", "Expresiones de viaje"),
};

export const feriaLessons: Record<FeriaFocus, DestinationLesson> = {
  grammaire: {
    title: feriaTitles.grammaire,
    voice: "Hoy me quedan tomates para ensalada. ¿Cuántos querés llevar?",
    task: lstr(
      "Demande à la marchande si elle a aussi des tomates pour la sauce et si elle peut t’en mettre un kilo de côté. Adresse-toi à elle avec vos.",
      "Using vos, ask the vendor if she also has tomatoes for sauce and if she can set a kilo aside for you.",
      "Preguntale a la feriante si también tiene tomates para salsa y si puede guardarte un kilo. Tratala de vos.",
    ),
    model: "¿También tenés tomates para salsa? ¿Me podés guardar un kilo? Paso a buscarlo a la vuelta.",
  },
  vocabulaire: {
    title: feriaTitles.vocabulaire,
    voice: "Las peras de este cajón están bien maduras. Las de aquel puesto están más verdes.",
    task: lstr(
      "Achète des poires pour aujourd’hui et pour la fin de semaine. Précise la quantité et le degré de maturité que tu veux pour chaque lot.",
      "Buy pears for today and for the weekend. Say how many you want in each batch and how ripe they should be.",
      "Comprá peras para hoy y para el fin de semana. Indicá la cantidad y el punto de maduración de cada lote.",
    ),
    model: "Dame dos peras maduras para hoy y medio kilo de las más verdes para el fin de semana.",
  },
  voyage: {
    title: feriaTitles.voyage,
    voice: "Son doscientos pesos. Hoy no me anda el lector de tarjetas.",
    task: lstr(
      "Tu as seulement ta carte. Explique la situation, demande où retirer de l’argent et arrange-toi pour reprendre tes achats.",
      "You only have a card. Explain, ask where you can withdraw cash and arrange to pick up your shopping.",
      "Solo tenés tarjeta. Explicá la situación, preguntá dónde sacar efectivo y arreglá cómo retirar la compra.",
    ),
    model: "Solo tengo tarjeta. ¿Sabés si hay un cajero cerca? Si me guardás la bolsa, vuelvo enseguida.",
  },
};

export function feriaPath(focus: FeriaFocus) {
  return mapPath("uruguay") + "/feria/" + focus;
}
