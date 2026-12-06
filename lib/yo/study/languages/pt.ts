import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "Seu trem foi cancelado. O próximo sai às quatro e dez.",
    reply: "Tenho uma conexão às cinco. Se eu pegar esse trem, talvez perca a conexão. Tem outro caminho para chegar a tempo?",
    grammarCue: "O próximo trem pode atrasar. Vou perder a conexão.",
    grammarAnswer: "Se o próximo trem atrasar, vou perder a conexão.",
    grammarNote: lstr("Après se, atrasar est ici le futur du subjonctif. Pour ce verbe régulier, sa forme à la troisième personne du singulier ressemble à l’infinitif.", "After se, atrasar is the future subjunctive here. For this regular verb, the third-person singular looks like the infinitive.", "Después de se, atrasar es aquí el futuro de subjuntivo. En este verbo regular la tercera persona del singular coincide con el infinitivo."),
    terms: ["a conexão", "a plataforma", "o atraso"],
    vocabAnswer: "Meu trem está com atraso. De qual plataforma sai o trem da minha conexão?",
    travelAnswer: "Posso usar esta passagem no próximo trem?",
  },
  hotel: {
    speaker: "Sua reserva está marcada para amanhã. Não aparece nada no seu nome para hoje.",
    reply: "O e-mail de confirmação mostra a data de hoje. Posso mostrar para você. Tem algum quarto para esta noite?",
    grammarCue: "Confira a data de novo.",
    grammarAnswer: "Você poderia conferir a data de novo, por favor?",
    grammarNote: lstr("Poderia est le conditionnel de poder. Avec l’infinitif conferir, il forme une demande polie courante au Brésil.", "Poderia is the conditional of poder. With the infinitive conferir, it forms a common polite request in Brazil.", "Poderia es el condicional de poder. Con el infinitivo conferir forma una petición cortés habitual en Brasil."),
    terms: ["a confirmação", "um quarto disponível", "por uma noite"],
    vocabAnswer: "Aqui está a confirmação. Tem um quarto disponível por uma noite?",
    travelAnswer: "Onde posso deixar a bagagem enquanto o quarto não fica pronto?",
  },
  bag: {
    speaker: "Encontramos duas malas perto da entrada. Como é a sua? O que tem dentro?",
    reply: "A minha é azul-marinho e está com o zíper quebrado. Tem um caderno dentro. Como faço para buscar a mala?",
    grammarCue: "Eu estava esperando o ônibus. Percebi que minha mala tinha sumido.",
    grammarAnswer: "Eu estava esperando o ônibus quando percebi que minha mala tinha sumido.",
    grammarNote: lstr("Estava esperando (estar à l’imparfait + gérondif) présente l’action en cours. Percebi au prétérit situe la découverte.", "Estava esperando (imperfect estar plus gerund) presents an ongoing action. The preterite percebi marks the realization.", "Estava esperando (estar en imperfecto más gerundio) presenta la acción en curso. El pretérito percebi marca el descubrimiento."),
    terms: ["o bolso da frente", "o zíper", "a etiqueta da mala"],
    vocabAnswer: "O zíper do bolso da frente está quebrado e meu nome está na etiqueta da mala.",
    travelAnswer: "Onde posso comunicar a perda da minha mala? Como faço para falar com o setor de achados e perdidos depois?",
  },
} satisfies LanguageMaterial;
