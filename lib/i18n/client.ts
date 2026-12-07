"use client";

import { useCallback, useState } from "react";
import { translate } from "./dictionaries";
import {
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  detectLocale,
  isLocale,
  localeFromAcceptLanguage,
  localeToBcp47,
  normalizeLocale,
  type Dictionary,
  type Locale,
  type TranslationKey,
} from "./types";

export function t(locale: Locale | string | null | undefined, key: TranslationKey): string {
  // Missing keys resolve through LOCALE_FALLBACKS (pt → es → en), never to a raw key.
  return translate(normalizeLocale(locale), key);
}

export function useTranslation(initialLocale: Locale | string | null | undefined = DEFAULT_LOCALE) {
  const [locale, setLocaleState] = useState<Locale>(normalizeLocale(initialLocale));

  const translate = useCallback((key: TranslationKey) => t(locale, key), [locale]);
  const setLocale = useCallback((nextLocale: Locale | string) => {
    setLocaleState(normalizeLocale(nextLocale));
  }, []);

  return {
    t: translate,
    locale,
    setLocale,
  };
}

export {
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  detectLocale,
  isLocale,
  localeFromAcceptLanguage,
  localeToBcp47,
  normalizeLocale,
};

export type { Dictionary, Locale, TranslationKey };
