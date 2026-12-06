import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "Your train’s been cancelled. The next one leaves at ten past four.",
    reply: "I have a connection at five. If I take that train, I might miss it. Is there another way to get there in time?",
    grammarCue: "The next train might run late. I’ll miss my connection.",
    grammarAnswer: "If the next train runs late, I’ll miss my connection.",
    grammarNote: lstr("Pour une éventualité future, la proposition en if prend ici le présent simple. Will porte la conséquence.", "Use the present simple in the if-clause for this future possibility, and will for its consequence.", "Usa el presente simple en la cláusula con if para esta posibilidad futura y will para la consecuencia."),
    terms: ["a connection", "a platform", "a delay"],
    vocabAnswer: "There’s a delay. Which platform does my connecting train leave from?",
    travelAnswer: "Can I use this ticket on the next train?",
  },
  hotel: {
    speaker: "I can see a booking for tomorrow, but nothing under your name for tonight.",
    reply: "My confirmation email says tonight. Could you take a look and see if there’s a room I could stay in?",
    grammarCue: "Check the date again.",
    grammarAnswer: "Could you check the date again, please?",
    grammarNote: lstr("Could you suivi de la base verbale transforme l’instruction en demande polie. Ici, could exprime la distance de politesse.", "Could you plus the base verb turns an instruction into a polite request. Here could signals politeness.", "Could you seguido del verbo en forma base convierte la instrucción en una petición cortés. Aquí could expresa cortesía."),
    terms: ["the confirmation", "an available room", "for one night"],
    vocabAnswer: "Here’s my confirmation. Do you have an available room for one night?",
    travelAnswer: "Where can I leave my bags until the room is ready?",
  },
  bag: {
    speaker: "We found two suitcases near the entrance. What does yours look like, and what’s inside?",
    reply: "Mine is navy blue with a broken zipper. There’s a notebook inside. How can I pick it up?",
    grammarCue: "I was waiting for the bus. I noticed my suitcase was missing.",
    grammarAnswer: "I was waiting for the bus when I noticed my suitcase was missing.",
    grammarNote: lstr("Was waiting est le passé progressif. Le prétérit noticed marque le moment précis de la découverte.", "Was waiting is the past continuous. The simple past noticed marks the moment of discovery.", "Was waiting es el pasado continuo. El pasado simple noticed marca el momento en que te diste cuenta."),
    terms: ["the front pocket", "the zipper", "the luggage tag"],
    vocabAnswer: "The zipper on the front pocket is broken, and my name is on the luggage tag.",
    travelAnswer: "Where can I report a missing suitcase? How do I get in touch with lost and found later?",
  },
} satisfies LanguageMaterial;
