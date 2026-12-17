import type { YoLocale } from "./types";

export const contentMetaLabels = {
  "meta.strand.input": {
    fr: "Écouter et lire",
    en: "Listening and reading",
    es: "Escuchar y leer",
  },
  "meta.strand.output": {
    fr: "Parler et écrire",
    en: "Speaking and writing",
    es: "Hablar y escribir",
  },
  "meta.strand.language": {
    fr: "Étudier la langue",
    en: "Studying the language",
    es: "Estudiar la lengua",
  },
  "meta.strand.fluency": {
    fr: "Gagner en aisance",
    en: "Building fluency",
    es: "Ganar soltura",
  },
  "meta.strand.balance": {
    fr: "Le cours répartit la pratique entre les quatre volets de façon équilibrée.",
    en: "The course balances practice across all four strands.",
    es: "El curso reparte la práctica de forma equilibrada entre los cuatro ejes.",
  },
  "meta.strand.imbalance": {
    fr: "Le volet « {strand} » occupe le plus de temps dans cette partie du cours. {suggestion}",
    en: "The “{strand}” strand takes the most time in this part of the course. {suggestion}",
    es: "El eje «{strand}» ocupa más tiempo en esta parte del curso. {suggestion}",
  },
  "meta.families.taught": {
    fr: "{count} familles de mots enseignées",
    en: "{count} word families taught",
    es: "{count} familias de palabras enseñadas",
  },
  "meta.families.productive": {
    fr: "dont {count} que le cours te fait produire",
    en: "including {count} that the course asks you to produce",
    es: "de las cuales {count} se practican en tareas de producción",
  },
  "meta.families.recognise_note": {
    fr: "Ce total décrit le contenu du cours. Le contrôle de vocabulaire mesure les mots que tu reconnais.",
    en: "This total describes the course content. The vocabulary check measures the words you recognise.",
    es: "Este total describe el contenido del curso. El control de vocabulario mide las palabras que reconoces.",
  },
  "meta.cando.worked_in": {
    fr: "Leçons où tu peux pratiquer : {lessons}",
    en: "Lessons where you can practise: {lessons}",
    es: "Lecciones en las que puedes practicar: {lessons}",
  },
  "meta.cando.no_lesson": {
    fr: "Aucune leçon ne travaille encore cette situation.",
    en: "No lesson practises this situation yet.",
    es: "Todavía no hay una lección para practicar esta situación.",
  },
} satisfies Record<string, Record<YoLocale, string>>;
