import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "Il suo treno è stato cancellato. Il prossimo parte alle quattro e dieci.",
    reply: "Alle cinque ho una coincidenza. Se prendo quel treno, rischio di perderla. C’è un altro modo per arrivarci in tempo?",
    grammarCue: "Il prossimo treno arriva in ritardo. Perdo la coincidenza.",
    grammarAnswer: "Se il prossimo treno arriva in ritardo, perderò la coincidenza.",
    grammarNote: lstr("Pour une éventualité réelle, se accepte le présent de l’indicatif. Perderò met l’accent sur la conséquence à venir.", "For a real possibility, se can take the present indicative. Perderò emphasizes the future consequence.", "Para una posibilidad real, se admite el presente de indicativo. Perderò destaca la consecuencia futura."),
    terms: ["la coincidenza", "il binario", "il ritardo"],
    vocabAnswer: "Il mio treno è in ritardo. Da quale binario parte la mia coincidenza?",
    travelAnswer: "Posso prendere il prossimo treno con questo biglietto?",
  },
  hotel: {
    speaker: "Qui risulta una prenotazione per domani. Per stasera non vedo niente a suo nome.",
    reply: "Nella mia conferma c’è la data di oggi. Le faccio vedere l’e-mail. Avrebbe una camera per stanotte?",
    grammarCue: "Controlli di nuovo la data.",
    grammarAnswer: "Potrebbe ricontrollare la data, per favore?",
    grammarNote: lstr("Potrebbe est le conditionnel de potere à la personne de politesse Lei. Il introduit un infinitif et adoucit la demande.", "Potrebbe is the conditional of potere in the polite Lei form. An infinitive follows to make a softer request.", "Potrebbe es el condicional de potere en el trato de Lei. Introduce un infinitivo y suaviza la petición."),
    terms: ["la conferma", "una camera libera", "per una notte"],
    vocabAnswer: "Ecco la conferma. Avete una camera libera per una notte?",
    travelAnswer: "Dove posso lasciare i bagagli finché la camera non è pronta?",
  },
  bag: {
    speaker: "Abbiamo trovato due valigie vicino all’ingresso. Com’è fatta la sua? Che cosa c’è dentro?",
    reply: "La mia è blu scuro e ha la cerniera rotta. Dentro c’è un quaderno. Come posso ritirarla?",
    grammarCue: "Aspettavo l’autobus. Mi sono accorto che la valigia non c’era più.",
    grammarAnswer: "Mentre aspettavo l’autobus, mi sono accorto che la valigia non c’era più.",
    grammarNote: lstr("Aspettavo à l’imparfait pose le décor. Mi sono accorto au passato prossimo situe la prise de conscience. Une locutrice peut dire accorta.", "The imperfect aspettavo sets the scene. Mi sono accorto in the passato prossimo marks the realization. A female speaker can say accorta.", "El imperfecto aspettavo presenta la situación. Mi sono accorto en passato prossimo marca el momento de darse cuenta. Una hablante puede decir accorta."),
    terms: ["la tasca anteriore", "la cerniera", "l’etichetta del bagaglio"],
    vocabAnswer: "La cerniera della tasca anteriore è rotta. Sull’etichetta del bagaglio c’è il mio nome.",
    travelAnswer: "Dove posso segnalare lo smarrimento della valigia? Come posso contattare l’ufficio oggetti smarriti più tardi?",
  },
} satisfies LanguageMaterial;
