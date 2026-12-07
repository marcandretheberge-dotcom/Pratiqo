/**
 * Brazilian Portuguese (pt-BR) — targeted Spanish-learning funnel.
 *
 * Pratiqo's interface speaks Brazilian Portuguese only on the path a
 * Brazilian learner takes to learn Spanish: the YoPratiqo home (`/yo`)
 * and the Spanish course pages (`/yo/langues/espagnol/**`), plus the
 * sign-up / consent / checkout-gate copy those pages lead to. Everything
 * else resolves `pt` → `es` (see `LOCALE_FALLBACKS` and
 * `YO_LOCALE_FALLBACKS`).
 *
 * This module is pure (no Next.js imports) so the proxy, pages and tests
 * can share it.
 */

import { localeFromAcceptLanguage, normalizeLocale } from "@/lib/i18n/types";
import type { YoInterfaceLocale } from "@/lib/yo/types";

/** Locales offered by the language selector on funnel pages. */
export const YO_PT_FUNNEL_LOCALES = ["fr", "en", "es", "pt"] as const satisfies readonly YoInterfaceLocale[];

/** Exact routes and route prefixes translated to pt-BR. */
const FUNNEL_EXACT = ["/yo"] as const;
const FUNNEL_PREFIXES = ["/yo/langues/espagnol"] as const;

/**
 * Sub-routes of the Spanish course that are NOT translated yet and must not
 * be advertised as Portuguese. They still render (Spanish fallback) when
 * `?lang=pt` is passed; they are just excluded from the entry redirect.
 * The Uruguayan track (`pays/uruguay`) is built in a separate session.
 */
const FUNNEL_EXCLUDED_PREFIXES = ["/yo/langues/espagnol/pays/uruguay"] as const;

function stripTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

/** True when `pathname` belongs to the pt-BR Spanish-learning funnel. */
export function isYoPtFunnelPath(pathname: string): boolean {
  const path = stripTrailingSlash(pathname);
  if (FUNNEL_EXCLUDED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return false;
  }
  if ((FUNNEL_EXACT as readonly string[]).includes(path)) return true;
  return FUNNEL_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export type YoPtEntryRequest = {
  pathname: string;
  /** Raw query string including the leading `?` (or empty). */
  search: string;
  acceptLanguage: string | null;
  /** Value of the `pratiqo-locale` cookie (explicit site-wide choice). */
  localeCookie: string | null;
  /** `Sec-Fetch-Dest` request header. */
  secFetchDest: string | null;
  /** `Sec-Fetch-Site` request header. */
  secFetchSite: string | null;
};

/**
 * Decide whether a request entering the funnel should be redirected to its
 * `?lang=pt` version. Returns the relative URL to redirect to, or `null`.
 *
 * Only a top-level document navigation that ENTERS the site (link from
 * Instagram, typed URL, bookmark: `Sec-Fetch-Site` is `cross-site` or `none`)
 * and carries no explicit `lang` is redirected. Same-site navigation never
 * is, so a visitor who clicks "FR" on a Portuguese page stays in French.
 * An explicit `pratiqo-locale` cookie wins over the browser language.
 */
export function resolveYoPtEntryRedirect(request: YoPtEntryRequest): string | null {
  if (!isYoPtFunnelPath(request.pathname)) return null;
  if (request.secFetchDest !== "document") return null;
  if (request.secFetchSite !== "cross-site" && request.secFetchSite !== "none") return null;

  const params = new URLSearchParams(request.search.startsWith("?") ? request.search.slice(1) : request.search);
  if (params.has("lang")) return null;

  const preferred = request.localeCookie
    ? normalizeLocale(request.localeCookie)
    : localeFromAcceptLanguage(request.acceptLanguage, "fr");
  if (preferred !== "pt") return null;

  params.set("lang", "pt");
  return `${request.pathname}?${params.toString()}`;
}
