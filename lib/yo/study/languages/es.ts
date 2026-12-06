import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "Han cancelado su tren. El siguiente sale a las cuatro y diez.",
    reply: "Tengo una conexión a las cinco. Si tomo ese tren, puede que la pierda. ¿Hay otra forma de llegar a tiempo?",
    grammarCue: "El siguiente tren llega tarde. Pierdo la conexión.",
    grammarAnswer: "Si el siguiente tren llega tarde, perderé la conexión.",
    grammarNote: lstr("Dans cette hypothèse réaliste, si est suivi du présent llega. Le futur perderé souligne la conséquence.", "For this realistic possibility, si takes the present llega. The future perderé emphasizes the consequence.", "En esta hipótesis real, si va seguido del presente llega. El futuro perderé destaca la consecuencia."),
    terms: ["la conexión", "el andén", "el retraso"],
    vocabAnswer: "Mi tren lleva retraso. ¿De qué andén sale el tren de mi conexión?",
    travelAnswer: "¿Puedo usar este boleto en el siguiente tren?",
  },
  hotel: {
    speaker: "Su reserva aparece para mañana. Para esta noche no encuentro nada a su nombre.",
    reply: "El correo de confirmación dice que es para hoy. Se lo puedo mostrar. ¿Tendría una habitación para esta noche?",
    grammarCue: "Revise la fecha otra vez.",
    grammarAnswer: "¿Podría revisar la fecha otra vez, por favor?",
    grammarNote: lstr("Podría est ici le conditionnel de poder avec usted. Le verbe qui suit reste à l’infinitif.", "Podría is the conditional of poder with formal usted here. The following verb stays in the infinitive.", "Podría es aquí el condicional de poder con usted. El verbo que sigue queda en infinitivo."),
    terms: ["la confirmación", "una habitación disponible", "por una noche"],
    vocabAnswer: "Aquí está mi confirmación. ¿Tiene una habitación disponible por una noche?",
    travelAnswer: "¿Dónde puedo dejar mi equipaje hasta que la habitación esté lista?",
  },
  bag: {
    speaker: "Encontramos dos maletas cerca de la entrada. ¿Cómo es la suya? ¿Qué lleva dentro?",
    reply: "La mía es azul marino y tiene el cierre roto. Dentro hay un cuaderno. ¿Cómo puedo recuperarla?",
    grammarCue: "Estaba esperando el autobús. Me di cuenta de que mi maleta había desaparecido.",
    grammarAnswer: "Mientras esperaba el autobús, me di cuenta de que mi maleta había desaparecido.",
    grammarNote: lstr("Esperaba à l’imparfait présente l’action en cours. Me di cuenta au prétérit marque la découverte.", "The imperfect esperaba presents the ongoing action. The preterite me di cuenta marks the realization.", "El imperfecto esperaba presenta la acción en curso. El pretérito me di cuenta marca el momento del descubrimiento."),
    terms: ["el bolsillo delantero", "el cierre", "la etiqueta del equipaje"],
    vocabAnswer: "El cierre del bolsillo delantero está roto y la etiqueta del equipaje lleva mi nombre.",
    travelAnswer: "¿Dónde puedo avisar de que he perdido una maleta? ¿Cómo puedo contactar luego con la oficina de objetos perdidos?",
  },
} satisfies LanguageMaterial;
