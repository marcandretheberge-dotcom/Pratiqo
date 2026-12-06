import type { YoLearningLanguage } from "../config/languages";
import { buildYoLocaleHref, lstr } from "../localize";
import type { YoLocale } from "../types";

export const studyTracks = {
  intermediate: lstr("Conversation intermédiaire", "Intermediate conversation", "Conversación intermedia"),
  grammar: lstr("Grammaire en contexte", "Grammar in context", "Gramática en contexto"),
  vocabulary: lstr("Enrichir mon vocabulaire", "Build vocabulary", "Ampliar mi vocabulario"),
  travel: lstr("Expressions de voyage", "Travel expressions", "Expresiones para viajar"),
};
export type StudyFocus = keyof typeof studyTracks;
export const studyFocuses = Object.keys(studyTracks) as StudyFocus[];
export const studyHeading = lstr("Tu connais déjà les bases ?", "Already know the basics?", "¿Ya conoces lo básico?");
export const sceneTitles = {
  train: lstr("Correspondance en train", "A connecting train", "Una conexión de tren"),
  hotel: lstr("Erreur de réservation", "A booking mix-up", "Una reserva equivocada"),
  bag: lstr("Bagage perdu", "A missing bag", "Una maleta perdida"),
};
export type StudyScene = keyof typeof sceneTitles;
export const studyScenes = Object.keys(sceneTitles) as StudyScene[];

export function studyHref(language: YoLearningLanguage, focus: StudyFocus, locale: YoLocale, scene: StudyScene = "train") {
  const path = `/yo/pratique/${language}/${focus}`;
  return buildYoLocaleHref(scene === "train" ? path : `${path}?scene=${scene}`, locale);
}
