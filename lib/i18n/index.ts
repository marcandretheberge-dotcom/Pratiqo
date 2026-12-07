export type { Dictionary, Locale, PartialDictionary, TranslationKey } from "./types";
export {
  DEFAULT_LOCALE,
  LOCALE_FALLBACKS,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  detectLocale,
  isLocale,
  localeFromAcceptLanguage,
  localeToBcp47,
  normalizeLocale,
} from "./types";
export { getDictionary, getLocale, t } from "./server";
