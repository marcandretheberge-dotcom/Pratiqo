/**
 * YoPratiqo — tiny, dependency-free localization helpers.
 *
 * Used by every Yo component that renders user-facing copy. Two design
 * decisions to keep this lightweight:
 *   - No external i18n library. Yo data already carries both languages
 *     side-by-side as `YoLocalizedString`, so a runtime lookup is enough.
 *   - No global locale store / React Context. The page reads `?lang=`
 *     once on the server and threads `locale` down via plain props. That
 *     keeps the page eligible for static generation in Phase 2 and avoids
 *     hydration mismatches.
 */

import type { YoInterfaceLocale, YoLocale, YoLocalizedString, YoCurrency } from "@/lib/yo/types";

export const YO_DEFAULT_LOCALE: YoLocale = "fr";

/**
 * Set of locale codes every Yo component has authored copy for. Kept as
 * a runtime tuple so `getYoLocale` doesn't need to be edited every time
 * `YoLocale` widens — add the new code here and the parser picks it
 * up automatically.
 */
const YO_LOCALES = ["fr", "en", "es"] as const satisfies readonly YoLocale[];

/** Every interface locale, including the targeted Brazilian Portuguese. */
export const YO_INTERFACE_LOCALES = ["fr", "en", "es", "pt"] as const satisfies readonly YoInterfaceLocale[];

/**
 * Fallback chain applied by `t()` when a record has no value for the
 * requested locale. Brazilian Portuguese is a targeted locale (Spanish
 * funnel only): Brazilians read Spanish far more easily than French, so
 * missing `pt` copy resolves to `es` first, then `en`, and finally the
 * always-present `fr` source.
 */
export const YO_LOCALE_FALLBACKS: Record<YoInterfaceLocale, readonly YoInterfaceLocale[]> = {
  fr: ["fr"],
  en: ["en", "fr"],
  es: ["es", "fr"],
  pt: ["pt", "es", "en", "fr"],
};

/** Regional / human aliases accepted by `?lang=` (e.g. `pt-BR`). */
const YO_LOCALE_ALIASES: Record<string, YoInterfaceLocale> = {
  "pt-br": "pt",
  pt_br: "pt",
  "pt-pt": "pt",
  br: "pt",
};

/**
 * Resolve a free-form `?lang=` value to a known `YoInterfaceLocale`
 * (`fr`, `en`, `es` or `pt`; `pt-BR` and `pt_BR` are accepted). Anything
 * outside the known set collapses back to the default "fr" so the
 * Quebec audience keeps working even if a typo or unknown locale is
 * passed. Use this on surfaces translated to Brazilian Portuguese.
 */
export function getYoInterfaceLocale(input?: string | string[] | null): YoInterfaceLocale {
  if (Array.isArray(input)) {
    return getYoInterfaceLocale(input[0]);
  }
  if (typeof input !== "string") {
    return YO_DEFAULT_LOCALE;
  }
  const normalized = input.trim().toLowerCase();
  if ((YO_INTERFACE_LOCALES as readonly string[]).includes(normalized)) {
    return normalized as YoInterfaceLocale;
  }
  return YO_LOCALE_ALIASES[normalized] ?? YO_DEFAULT_LOCALE;
}

/**
 * Resolve a free-form `?lang=` value to a `YoLocale` for surfaces that
 * have not been translated to Brazilian Portuguese: `?lang=pt` resolves
 * to Spanish (the targeted pt → es fallback) instead of the French
 * default.
 */
export function getYoLocale(input?: string | string[] | null): YoLocale {
  return yoLegacyLocale(getYoInterfaceLocale(input));
}

export function isYoLocale(value: string): value is YoLocale {
  return (YO_LOCALES as readonly string[]).includes(value);
}

/**
 * Pluck a localized value. Walks `YO_LOCALE_FALLBACKS` when the requested
 * locale is missing and always ends on FR — the source of truth because
 * every Yo data record was authored in French first. ES and PT were added
 * later, so `value.es` / `value.pt` may legitimately be `undefined`.
 */
export function t(value: YoLocalizedString, locale: YoInterfaceLocale): string {
  for (const candidate of YO_LOCALE_FALLBACKS[locale] ?? YO_LOCALE_FALLBACKS.fr) {
    const raw = value[candidate];
    if (typeof raw === "string" && raw.length > 0) return raw;
  }
  return value.fr;
}

/**
 * Pick from an inline copy table such as `{ fr, en, es?, pt? }` with the
 * same fallback chain as `t()`. Lets page-level copy objects that predate
 * `pt` keep their shape while still resolving for a Brazilian visitor.
 */
export function pickYoCopy<T>(
  table: { fr: T; en?: T; es?: T; pt?: T },
  locale: YoInterfaceLocale,
): T {
  for (const candidate of YO_LOCALE_FALLBACKS[locale] ?? YO_LOCALE_FALLBACKS.fr) {
    const value = table[candidate];
    if (value !== undefined) return value;
  }
  return table.fr;
}

/**
 * Map an interface locale to a `YoLocale` that every component has
 * authored copy for. Use at the edge of components that have not been
 * translated to `pt`: a Brazilian visitor then sees Spanish copy.
 */
export function yoLegacyLocale(locale: YoInterfaceLocale): YoLocale {
  return locale === "pt" ? "es" : locale;
}

/**
 * Compact builder used in the data file. `lstr("Bonjour", "Hello",
 * "Hola", "Olá")` reads better than `{ fr: "Bonjour", en: "Hello", es:
 * "Hola", pt: "Olá" }`. When `en` is omitted both `en` and `es` receive the FR
 * value; when `es` or `pt` is omitted, the `t()` helper walks the
 * fallback chain (pt → es → en → fr) at render time.
 *
 * The object overload — `lstr({ fr, en, es, pt })` — is handy when only
 * some locales are authored (e.g. adding `pt` to a string with no `es`).
 *
 * Brazilian Portuguese strings are machine-assisted drafts until a native
 * reviewer signs them off: see `docs/i18n/pt-BR-native-review.md`.
 */
export function lstr(value: { fr: string; en?: string; es?: string; pt?: string }): YoLocalizedString;
export function lstr(fr: string, en?: string, es?: string, pt?: string): YoLocalizedString;
export function lstr(
  frOrValue: string | { fr: string; en?: string; es?: string; pt?: string },
  en?: string,
  es?: string,
  pt?: string,
): YoLocalizedString {
  if (typeof frOrValue === "object") {
    return lstr(frOrValue.fr, frOrValue.en, frOrValue.es, frOrValue.pt);
  }
  const fr = frOrValue;
  return {
    fr,
    en: en ?? fr,
    ...(typeof es === "string" ? { es } : {}),
    ...(typeof pt === "string" ? { pt } : {}),
  };
}

/**
 * Format a Yo price in the locale's conventional shape.
 *
 * Quebec French commonly writes "$24,99 CAD" (dollar prefix + comma
 * decimal); Canadian English writes "$24.99 CAD". Brazilian Portuguese
 * also uses a comma decimal. Currency code stays after the number and is
 * uppercase ISO 4217 — prices are NOT converted to BRL (open question for
 * the Brazilian launch).
 */
export function formatYoPrice(
  cents: number,
  locale: YoInterfaceLocale,
  currency: YoCurrency = "CAD",
): string {
  const safeCents = Number.isFinite(cents) && cents >= 0 ? cents : 0;
  const decimal = (safeCents / 100).toFixed(2);
  const formatted = locale === "fr" || locale === "pt" ? decimal.replace(".", ",") : decimal;
  return `$${formatted} ${currency}`;
}

/**
 * Build the language-toggle URL pair for the current page.
 *
 * Used by `YoIntroExperience` to render a small "Voir en anglais" /
 * "View in French" pill so users can switch locales without leaving the
 * page. Kept pure: pass in the current pathname + the target locale and
 * the helper returns the matching query string.
 */
export function buildYoLocaleHref(
  basePathname: string,
  targetLocale: YoInterfaceLocale,
): string {
  // Keep the selected course, unrelated queries and the complete fragment.
  // set/delete also remove duplicate lang keys instead of appending a second one.
  const hashAt = basePathname.indexOf("#");
  const base = hashAt < 0 ? basePathname : basePathname.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : basePathname.slice(hashAt);
  const queryAt = base.indexOf("?");
  const pathname = queryAt < 0 ? base : base.slice(0, queryAt);
  const params = new URLSearchParams(queryAt < 0 ? "" : base.slice(queryAt + 1));
  if (targetLocale === YO_DEFAULT_LOCALE) params.delete("lang");
  else params.set("lang", targetLocale);
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}

/**
 * BCP-47 `<html lang>` attribute matching a YoLocale. Used by Yo
 * Server Components that want to scope ES rendering for screen
 * readers and browser language hints (e.g. inside the premium
 * module shell when locale === "es").
 */
export function htmlLangFor(locale: YoInterfaceLocale): string {
  switch (locale) {
    case "en":
      return "en";
    case "es":
      return "es";
    case "pt":
      return "pt-BR";
    case "fr":
    default:
      return "fr-CA";
  }
}
