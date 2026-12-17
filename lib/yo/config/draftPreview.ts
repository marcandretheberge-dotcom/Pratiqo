import { isYoDraftLanguage } from "./languages";

type Env = Record<string, string | undefined>;

/**
 * A draft language (Arabic today) stays out of the catalogue and answers 404
 * until a native speaker has reviewed it. Reviewers can open it on a preview
 * deployment or locally with YOPRATIQO_DRAFT_LANGUAGES_PREVIEW=1.
 * Production never shows a draft, even if the flag is set by mistake.
 */
export function isYoDraftPreviewEnabled(env: Env = process.env): boolean {
  return env.YOPRATIQO_DRAFT_LANGUAGES_PREVIEW === "1" && env.VERCEL_ENV !== "production";
}

/** Published languages are always visible; a draft only in preview. */
export function isYoLanguageVisible(language: unknown, env: Env = process.env): boolean {
  return !isYoDraftLanguage(language) || isYoDraftPreviewEnabled(env);
}
