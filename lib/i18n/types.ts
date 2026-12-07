// Type-only: keeps the dictionary out of bundles that only need locale helpers (e.g. proxy).
import type en from "./locales/en.json";

export type Locale = "en" | "fr" | "es" | "pt";
export type TranslationKey = keyof typeof en;
export type Dictionary = Record<TranslationKey, string>;
/**
 * A dictionary that may be incomplete. Brazilian Portuguese (`pt`) is a
 * TARGETED locale: only the Spanish-learning funnel (YoPratiqo home, the
 * Spanish course, sign-up/consent and the checkout gate) is translated.
 * Every other key resolves through `LOCALE_FALLBACKS` (pt → es → en).
 */
export type PartialDictionary = Partial<Dictionary>;
export type LegacyLocale = Locale | "en-CA" | "fr-CA" | "es-419" | "es-UY" | "pt-BR";

/**
 * Locales with complete copy across the whole product (every JSON key, every
 * inline `Record<…>` copy table, every email). `pt` is targeted, so code that
 * keeps a typed copy table per locale indexes it with `completeLocale(locale)`.
 */
export type CompleteLocale = Exclude<Locale, "pt">;

/** Map an interface locale to a complete one: Brazilian Portuguese → Spanish. */
export function completeLocale(locale: Locale): CompleteLocale {
  return locale === "pt" ? "es" : locale;
}

export const DEFAULT_LOCALE: Locale = "en";
export const SUPPORTED_LOCALES = ["en", "fr", "es", "pt"] as const satisfies readonly Locale[];

/** Human-facing name of each interface locale, written in that locale. */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  es: "Español",
  pt: "Português (Brasil)",
};

/**
 * Ordered fallback chain used when a key is missing in a locale. The last
 * entry is always the source dictionary (`en`, which is complete), so a lookup
 * never returns a raw key. `pt` falls back to Spanish first: the Brazilian
 * audience arriving through the Spanish course reads Spanish far more easily
 * than English.
 */
export const LOCALE_FALLBACKS: Record<Locale, readonly Locale[]> = {
  en: ["en"],
  fr: ["fr", "en"],
  es: ["es", "en"],
  pt: ["pt", "es", "en"],
};

/**
 * Resolve `key` through the locale's fallback chain. Shared by the server,
 * client and legacy translation shims so the fallback rule lives in one place.
 */
export function resolveTranslation(
  dictionaries: Record<Locale, PartialDictionary>,
  locale: Locale,
  key: TranslationKey,
): string {
  for (const candidate of LOCALE_FALLBACKS[locale] ?? LOCALE_FALLBACKS[DEFAULT_LOCALE]) {
    const value = dictionaries[candidate]?.[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return String(key);
}

/**
 * Build a complete dictionary for `locale` by applying the fallback chain to
 * every key. Used by `getDictionary()` callers that index the object directly.
 */
export function buildFallbackDictionary(
  dictionaries: Record<Locale, PartialDictionary>,
  locale: Locale,
): Dictionary {
  const chain = [...(LOCALE_FALLBACKS[locale] ?? [DEFAULT_LOCALE])].reverse();
  return Object.assign({}, ...chain.map((candidate) => dictionaries[candidate] ?? {})) as Dictionary;
}

/**
 * Normalize any locale-shaped value (BCP 47 tag, underscore variant, or
 * human-readable language name) to one of the supported locales.
 *
 * Historically this helper only recognized the strict BCP 47 set
 * (`fr`, `fr-CA`, `fr-*`, etc.) and fell through to `DEFAULT_LOCALE` for
 * everything else. That caused booking reminder emails to be sent in English
 * to French-speaking users whose stored locale was `fr_CA` (underscore form
 * coming back from some auth providers) or `français` / `French` (human-name
 * form coming from a saved profile preference). The migration
 * `020_normalize_locale_codes.sql` handles the underscore form on disk, but
 * the runtime helper was not aligned with the contract.
 *
 * The DEFAULT_LOCALE fall-through is preserved so frontend UI defaults stay
 * stable for genuinely unknown values (e.g. `"klingon"`).
 */
export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE;
  const raw = String(value).trim();
  if (!raw) return DEFAULT_LOCALE;

  // Fast path: existing exact / prefix checks preserve previous behavior.
  if (raw === "fr" || raw === "fr-CA" || raw.startsWith("fr-")) return "fr";
  if (raw === "es" || raw === "es-419" || raw === "es-UY" || raw.startsWith("es-")) return "es";
  if (raw === "en" || raw === "en-CA" || raw.startsWith("en-")) return "en";
  if (raw === "pt" || raw === "pt-BR" || raw.startsWith("pt-")) return "pt";

  // Defensive normalization: lowercase, swap `_` for `-`, strip diacritics.
  // Matches the on-disk normalization defined in
  // supabase/migrations/020_normalize_locale_codes.sql so the runtime helper
  // and the database stay consistent.
  const norm = raw
    .toLowerCase()
    .replace(/_/g, "-")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

  if (norm === "fr" || norm.startsWith("fr-")) return "fr";
  if (norm === "es" || norm.startsWith("es-")) return "es";
  if (norm === "en" || norm.startsWith("en-")) return "en";
  if (norm === "pt" || norm.startsWith("pt-")) return "pt";

  // Human-readable language names (FR/EN/ES contract from the launch brief).
  if (norm === "french" || norm === "francais") return "fr";
  if (norm === "english" || norm === "anglais" || norm === "ingles") return "en";
  if (norm === "spanish" || norm === "espanol" || norm === "espagnol") return "es";
  if (
    norm === "portuguese" ||
    norm === "portugues" ||
    norm === "portugais" ||
    norm === "portugues (brasil)" ||
    norm === "portugues do brasil" ||
    norm === "brazilian portuguese"
  ) {
    return "pt";
  }

  return DEFAULT_LOCALE;
}

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "fr" || value === "es" || value === "pt";
}

/** BCP 47 tag for Intl/date formatting. */
export function localeToBcp47(locale: Locale | string | null | undefined): string {
  const normalized = normalizeLocale(locale);
  if (normalized === "fr") return "fr-CA";
  if (normalized === "es") return "es-UY";
  if (normalized === "pt") return "pt-BR";
  return "en-CA";
}

/**
 * Pick the best supported locale from an `Accept-Language` header, honouring
 * q-values. Unsupported tags are skipped (so `de, pt-BR;q=0.8` → `pt`) and
 * `fallback` is returned only when nothing matches.
 */
export function localeFromAcceptLanguage(
  header: string | null | undefined,
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  if (!header) return fallback;
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((entry) => entry.tag && entry.tag !== "*" && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  for (const { tag } of ranked) {
    const primary = tag.split(/[-_]/)[0];
    if (isLocale(primary)) return primary;
  }
  return fallback;
}

export function detectLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  return localeFromAcceptLanguage(candidates.filter(Boolean).join(","));
}
