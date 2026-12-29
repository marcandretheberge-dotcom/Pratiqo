/** Exact replacements for audited missing or unseekable objects. No fuzzy matching or silent text changes. */
export const BUNDLED_AUDIO_REPAIRS: Readonly<Record<string,string>> = {
  "yo/fr/fr-quebec-workplace-survival-1/comprendre-consignes-simples/quebec-french/phrase/tiens-tenez.mp3": "/audio/yo/fr/tiens-tenez-v1.mp3",
  // Legacy dictionary and card controls use the same indexed MP3 frames as the later lessons.
  "yo/es/voyage/republique-dominicaine-a1-lesson-01/latin-american-neutral/word/el-arroz.mp3": "/audio/yo/extension/es-do/069.mp3",
  "yo/es/voyage/republique-dominicaine-a1-lesson-01/latin-american-neutral/word/el-cafe.mp3": "/audio/yo/extension/es-do/075.mp3",
  "yo/es/voyage/republique-dominicaine-a1-lesson-01/dominican-republic/phrase/el-colmado.mp3": "/audio/yo/extension/es-do/083.mp3",
  "yo/es/voyage/republique-dominicaine-a1-lesson-01/dominican-republic/phrase/la-guagua.mp3": "/audio/yo/extension/es-do/084.mp3",
  "yo/es/voyage/republique-dominicaine-a1-lesson-01/latin-american-neutral/word/la-playa.mp3": "/audio/yo/extension/es-do/177.mp3",
};
