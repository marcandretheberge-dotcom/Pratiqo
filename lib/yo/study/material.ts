import type { YoLearningLanguage } from "../config/languages";
import type { YoLocalizedString } from "../types";
import type { StudyScene } from "./navigation";

export type SceneMaterial = {
  speaker: string;
  reply: string;
  grammarCue: string;
  grammarAnswer: string;
  grammarNote: YoLocalizedString;
  terms: [string, string, string];
  vocabAnswer: string;
  travelAnswer: string;
};
export type LanguageMaterial = Record<StudyScene, SceneMaterial>;

const lessons = {
  it: () => import("./languages/it"),
  en: () => import("./languages/en"),
  es: () => import("./languages/es"),
  fr: () => import("./languages/fr"),
  de: () => import("./languages/de"),
  pt: () => import("./languages/pt"),
  ja: () => import("./languages/ja"),
  ko: () => import("./languages/ko"),
  ar: () => import("./languages/ar"),
  zh: () => import("./languages/zh"),
} satisfies Record<YoLearningLanguage, () => Promise<{ default: LanguageMaterial }>>;

export async function loadStudyMaterial(language: YoLearningLanguage) {
  return (await lessons[language]()).default;
}
