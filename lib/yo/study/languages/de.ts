import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "Ihr Zug fällt aus. Der nächste fährt um sechzehn Uhr zehn.",
    reply: "Mein Anschluss fährt um siebzehn Uhr. Wenn ich diesen Zug nehme, verpasse ich ihn vielleicht. Gibt es eine andere Verbindung?",
    grammarCue: "Der nächste Zug hat Verspätung. Ich verpasse meinen Anschluss.",
    grammarAnswer: "Wenn der nächste Zug Verspätung hat, verpasse ich meinen Anschluss.",
    grammarNote: lstr("Wenn renvoie le verbe conjugué hat à la fin de la subordonnée. Quand cette proposition vient en tête, la principale commence par le verbe conjugué verpasse.", "Wenn sends the finite verb hat to the end of its clause. With that clause first, the main clause starts with the finite verb verpasse.", "Wenn envía el verbo conjugado hat al final de la subordinada. Cuando esta va primero, la principal empieza por el verbo conjugado verpasse."),
    terms: ["der Anschluss", "der Bahnsteig", "die Verspätung"],
    vocabAnswer: "Mein Zug hat Verspätung. Von welchem Bahnsteig fährt mein Anschlusszug ab?",
    travelAnswer: "Gilt meine Fahrkarte auch für den nächsten Zug?",
  },
  hotel: {
    speaker: "Ihre Buchung ist für morgen. Für heute finde ich keine Reservierung auf Ihren Namen.",
    reply: "In meiner Bestätigung steht das heutige Datum. Ich zeige Ihnen gern die E-Mail. Hätten Sie für heute Nacht noch ein Zimmer?",
    grammarCue: "Prüfen Sie das Datum noch einmal.",
    grammarAnswer: "Könnten Sie das Datum bitte noch einmal prüfen?",
    grammarNote: lstr("Könnten est au Konjunktiv II et adoucit la demande avec Sie. L’infinitif prüfen va en fin de proposition.", "Könnten is in the Konjunktiv II and softens the request with Sie. The infinitive prüfen goes at the end.", "Könnten está en Konjunktiv II y suaviza la petición con Sie. El infinitivo prüfen va al final."),
    terms: ["die Bestätigung", "ein freies Zimmer", "für eine Nacht"],
    vocabAnswer: "Hier ist meine Bestätigung. Haben Sie ein freies Zimmer für eine Nacht?",
    travelAnswer: "Wo kann ich mein Gepäck lassen, bis mein Zimmer fertig ist?",
  },
  bag: {
    speaker: "Wir haben zwei Koffer in der Nähe des Eingangs gefunden. Wie sieht Ihrer aus und was ist drin?",
    reply: "Meiner ist dunkelblau und der Reißverschluss ist kaputt. Ein Notizbuch ist drin. Wie kann ich ihn abholen?",
    grammarCue: "Ich habe auf den Bus gewartet. Mir ist aufgefallen, dass mein Koffer weg war.",
    grammarAnswer: "Während ich auf den Bus gewartet habe, ist mir aufgefallen, dass mein Koffer weg war.",
    grammarNote: lstr("Während indique la simultanéité. Dans sa proposition, l’auxiliaire conjugué habe vient après le participe gewartet.", "Während signals that the events overlap. In its clause, the finite auxiliary habe follows the participle gewartet.", "Während indica simultaneidad. En su subordinada, el auxiliar conjugado habe sigue al participio gewartet."),
    terms: ["die Vordertasche", "der Reißverschluss", "der Kofferanhänger"],
    vocabAnswer: "Der Reißverschluss der Vordertasche ist kaputt und auf dem Kofferanhänger steht mein Name.",
    travelAnswer: "Wo kann ich meinen Koffer als verloren melden? Wie erreiche ich später das Fundbüro?",
  },
} satisfies LanguageMaterial;
