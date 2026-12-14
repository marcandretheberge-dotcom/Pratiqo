import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

/**
 * Levantine Arabic (Amman) practice scenes, written in Arabic script.
 * Draft authored on 2026-12-12: every sentence still needs review by a
 * Levantine speaker before the language is made public.
 */
export default {
  train: {
    speaker: "القطار الجاي متأخر نص ساعة.",
    reply: "لازم أغيّر القطار الساعة خمسة. في طريقة تانية؟",
    grammarCue: "القطار متأخر. ما بلحق القطار التاني.",
    grammarAnswer: "إذا القطار تأخّر، ما رح ألحق القطار التاني.",
    grammarNote: lstr("إذا suivi du passé pose la condition; رح annonce ce qui va arriver ensuite.", "إذا followed by the past sets the condition; رح announces what will happen next.", "إذا seguido del pasado plantea la condición; رح anuncia lo que pasará después."),
    terms: ["رصيف", "تذكرة", "تأخير"],
    vocabAnswer: "في تأخير. من أي رصيف بيطلع القطار التاني؟",
    travelAnswer: "بقدر آخد القطار الجاي بهالتذكرة؟",
  },
  hotel: {
    speaker: "حجزك من بكرة، مش من اليوم.",
    reply: "بإيميل التأكيد مكتوب من اليوم. في غرفة فاضية لليلة وحدة؟",
    grammarCue: "تتأكد من الحجز.",
    grammarAnswer: "لو سمحت، ممكن تتأكد من الحجز؟",
    grammarNote: lstr("ممكن suivi du présent demande poliment un service; لو سمحت adoucit la demande.", "ممكن followed by the present politely asks for a favour; لو سمحت softens the request.", "ممكن seguido del presente pide un favor con cortesía; لو سمحت suaviza la petición."),
    terms: ["تأكيد الحجز", "غرفة فاضية", "ليلة وحدة"],
    vocabAnswer: "هاد تأكيد الحجز. في غرفة فاضية لليلة وحدة؟",
    travelAnswer: "وين بقدر أترك الشنطة لحد ما تجهز الغرفة؟",
  },
  bag: {
    speaker: "كيف شكل الشنطة اللي ضاعت؟",
    reply: "شنطة كحلية، السحّاب خربان وجوّاتها دفتر. إذا لقيتوها، وين بقدر آخدها؟",
    grammarCue: "كنت أستنى الباص. انتبهت إنّو الشنطة مش معي.",
    grammarAnswer: "وأنا عم بستنى الباص، انتبهت إنّو الشنطة مش معي.",
    grammarNote: lstr("وأنا + عم + présent relie l’action en cours au moment où l’on remarque que le sac manque.", "وأنا + عم + present links the ongoing action to the moment you notice the bag is missing.", "وأنا + عم + presente une la acción en curso con el momento en que notas que falta la maleta."),
    terms: ["الجيبة القدّامية", "السحّاب", "بطاقة الشنطة"],
    vocabAnswer: "سحّاب الجيبة القدّامية خربان. اسمي مكتوب على بطاقة الشنطة.",
    travelAnswer: "وين بقدر بلّغ عن الشنطة الضايعة؟ وكيف بتواصل مع مكتب المفقودات بعدين؟",
  },
} satisfies LanguageMaterial;
