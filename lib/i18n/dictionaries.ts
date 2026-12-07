import en from "./locales/en.json";
import fr from "./locales/fr.json";
import es from "./locales/es.json";
import pt from "./locales/pt.json";
import {
  buildFallbackDictionary,
  resolveTranslation,
  type Dictionary,
  type Locale,
  type PartialDictionary,
  type TranslationKey,
} from "./types";

/**
 * Raw dictionaries. `en`, `fr` and `es` are complete (enforced by
 * `scripts/validate_i18n.ts`); `pt` is intentionally partial and only covers
 * the targeted Spanish-learning funnel. Use `translate()` or
 * `getFallbackDictionary()` rather than indexing `pt` directly.
 */
export const rawDictionaries: Record<Locale, PartialDictionary> = {
  en,
  fr,
  es,
  pt: pt as PartialDictionary,
};

const completeDictionaries = new Map<Locale, Dictionary>();

/** A complete dictionary for `locale`, with missing keys filled by the fallback chain. */
export function getFallbackDictionary(locale: Locale): Dictionary {
  let dictionary = completeDictionaries.get(locale);
  if (!dictionary) {
    dictionary = buildFallbackDictionary(rawDictionaries, locale);
    completeDictionaries.set(locale, dictionary);
  }
  return dictionary;
}

export function translate(locale: Locale, key: TranslationKey): string {
  return resolveTranslation(rawDictionaries, locale, key);
}
