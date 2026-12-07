import { cookies } from "next/headers";
import { getFallbackDictionary, translate } from "./dictionaries";
import {
  DEFAULT_LOCALE,
  normalizeLocale,
  type Dictionary,
  type Locale,
  type TranslationKey,
} from "./types";

/** Complete dictionary for the locale; missing `pt` keys resolve pt → es → en. */
export function getDictionary(locale: Locale | string | null | undefined = DEFAULT_LOCALE): Dictionary {
  return getFallbackDictionary(normalizeLocale(locale));
}

export function t(locale: Locale | string | null | undefined, key: TranslationKey): string {
  return translate(normalizeLocale(locale), key);
}

export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return normalizeLocale(cookieStore.get("pratiqo-locale")?.value);
}
