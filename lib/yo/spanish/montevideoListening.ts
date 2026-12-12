import { lstr } from "../localize";
import { parseTapProgress, tapProgressKey } from "../practice/tapProgress";
import type { TapRound } from "../practice/tapRounds";
import { montevideoVoicePath, phrases, type PhraseId } from "./montevideoArrival";
import type { StopId } from "./uruguayTrip";

function take(text: string, file: string) {
  return { text, path: "/audio/yo/es/montevideo/palacio-valeria-v1/" + file + ".mp3" };
}
const palace = {
  greeting: take("Hola, buen día.", "saludo"),
  residence: take("¿Y vos, dónde vivís?", "residencia"),
  door: take("Estoy en la puerta del Palacio Salvo.", "puerta-palacio"),
  tomorrow: take("¿Tenés tiempo mañana?", "encuentro"),
  slower: take("¿Podés hablar un poco más despacio?", "despacio"),
};
const captions = new Map<string, { speaker: string; fr: string; en: string }>([
  [palace.greeting.text, { speaker: "Yoppo", fr: "Salut, bonjour !", en: "Hi, good morning!" }],
  [phrases.present.es, { speaker: "Ana", ...phrases.present }],
  [palace.residence.text, { speaker: "Elena", fr: "Et toi, où habites-tu ?", en: "And you, where do you live?" }],
  [palace.door.text, { speaker: "Yoppo", fr: "Je suis à la porte du Palacio Salvo.", en: "I'm at the door of Palacio Salvo." }],
  [palace.tomorrow.text, { speaker: "Lucía", fr: "Tu as du temps demain ?", en: "Do you have time tomorrow?" }],
  [palace.slower.text, { speaker: "Elena", fr: "Tu peux parler un peu plus lentement ?", en: "Could you speak a little more slowly?" }],
  [phrases.food.es, { speaker: "Yoppo", ...phrases.food }],
]);
export const stopCaption = (text: string) => captions.get(text);
// A final period and sentence case do not change a word card. Questions, accents,
// speakers' actual sentences and word boundaries must not be guessed.
const key = (text: string) => text.trim().normalize("NFC").toLocaleLowerCase("es-UY").replace(/\.$/, "");
const clips = new Map([
  ...Object.entries(phrases).map(([id, phrase]) => [key(phrase.es), montevideoVoicePath(id as PhraseId)] as const),
  ...Object.values(palace).map(clip => [key(clip.text), clip.path] as const),
]);
export const approvedMontevideoClip = (text: string) => clips.get(key(text));
function hear(cue: string, prompt: ReturnType<typeof lstr>, answer: string, ...alternatives: string[]): TapRound {
  return { kind: "quiz", cue, prompt, answer, alternatives };
}
const authoredListening: Partial<Record<StopId, TapRound[]>> = {
  "palacio-salvo": [
    hear(palace.greeting.text, lstr("Yoppo te salue. À quel moment de la journée ?", "Yoppo greets you. What time of day is it?", "Yoppo te saluda. ¿En qué momento del día?"), "De mañana.", "De tarde.", "De noche."),
    hear(phrases.present.es, lstr("D’après Ana, de quel pays vient-elle ?", "Where does Ana say she is from?", "¿De qué país dice Ana que es?"), "De Canadá.", "De México.", "De Uruguay."),
    hear(palace.residence.text, lstr("Tu habites à Montevideo. Que réponds-tu à Elena ?", "You live in Montevideo. How do you answer Elena?", "Vivís en Montevideo. ¿Qué le respondés a Elena?"), "Vivo en Montevideo.", "Me llamo Ana.", "Son las cinco."),
    hear(palace.door.text, lstr("Tu vas retrouver Yoppo. Que cherches-tu au Palacio ?", "You're meeting Yoppo. What are you looking for at the Palacio?", "Vas a encontrarte con Yoppo. ¿Qué buscás en el Palacio?"), "La puerta.", "La torre.", "La ventana."),
    hear(palace.tomorrow.text, lstr("Tu es libre demain. Que réponds-tu à Lucía ?", "You're free tomorrow. How do you answer Lucía?", "Mañana tenés tiempo. ¿Qué le respondés a Lucía?"), "Sí, mañana puedo.", "Solo puedo hoy.", "Mañana no puedo."),
    hear(palace.slower.text, lstr("Qu’est-ce qu’Elena te demande de changer ?", "What does Elena ask you to change?", "¿Qué te pide Elena que cambies?"), "La velocidad al hablar.", "El lugar de encuentro.", "La hora de salida."),
  ],
  "mercado-del-puerto": [
    hear(phrases.food.es, lstr("D’après Yoppo, sur quoi cuit la viande au Mercado ?", "What does Yoppo say the meat is cooked on at the Mercado?", "Según Yoppo, ¿dónde se cocina la carne en el Mercado?"), "La parrilla.", "La mesa.", "La puerta."),
  ],
};
export const stopListening = (id: StopId) => authoredListening[id] ?? [];
export const listeningGameId = (id: StopId) => `uruguay-trip:${id}:voces`;
export function stopEntryExercise(id: StopId, read: (key: string) => string | null): "voces" | "core" {
  try {
    if (read(tapProgressKey(`uruguay-trip:${id}:core`))) return "core";
    const size = stopListening(id).length;
    const p = parseTapProgress(read(tapProgressKey(listeningGameId(id))), size);
    return p.position >= size + p.review.length ? "core" : "voces";
  } catch { return "core"; }
}
