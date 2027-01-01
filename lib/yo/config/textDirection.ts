import { learningLanguageId, type YoLearningLanguage } from "./languages";

/**
 * Writing direction of each target language. Only the target-language text
 * flips: the interface (fr/en/es) stays left-to-right around it.
 */
const RIGHT_TO_LEFT: ReadonlySet<YoLearningLanguage> = new Set<YoLearningLanguage>(["ar"]);

export type YoTextDirection = "ltr" | "rtl";

/** Unknown languages stay left-to-right: never guess a script direction. */
export function textDirection(language: unknown): YoTextDirection {
  const id = learningLanguageId(language);
  return id && RIGHT_TO_LEFT.has(id) ? "rtl" : "ltr";
}

export function isRightToLeft(language: unknown): boolean {
  return textDirection(language) === "rtl";
}

/**
 * Props for any element that shows target-language text (dialogue line,
 * tile, word bank, answer). Spread them on the element itself so screen
 * readers switch voice and the browser lays out Arabic correctly.
 */
export function targetTextProps(language: unknown): { lang?: string; dir: YoTextDirection } {
  const id = learningLanguageId(language);
  return id ? { lang: id, dir: textDirection(id) } : { dir: "ltr" };
}

// Layout: put dir on the container of a tile row. The browser then orders the
// tiles right-to-left; do not also reverse the array, or the order flips back.

/** dir attribute for target-language text: "rtl" for Arabic, absent otherwise so existing pages keep their markup. */
export function targetDir(language: unknown): "rtl" | undefined {
  return isRightToLeft(language) ? "rtl" : undefined;
}
