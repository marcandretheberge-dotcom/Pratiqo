import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  normalizeLocale,
  type Dictionary,
  type Locale,
  type TranslationKey,
} from "./i18n/types";
import { getFallbackDictionary, translate } from "./i18n/dictionaries";

export type { TranslationKey } from "./i18n/types";

/** Complete dictionaries per locale (`pt` gaps are filled via pt → es → en). */
export const translations: Record<Locale, Dictionary> = Object.fromEntries(
  SUPPORTED_LOCALES.map((locale) => [locale, getFallbackDictionary(locale)]),
) as Record<Locale, Dictionary>;

/**
 * Compatibility shim for the previous API: t(key, locale).
 * New server code should prefer: import { t } from "@/lib/i18n/server" and call t(locale, key).
 * New client code should prefer: import { useTranslation } from "@/lib/i18n/client".
 */
export function t(key: TranslationKey, locale: Locale | string | null | undefined = DEFAULT_LOCALE): string {
  return translate(normalizeLocale(locale), key);
}
