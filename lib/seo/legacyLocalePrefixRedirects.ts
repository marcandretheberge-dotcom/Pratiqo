import { SITE_URL } from "./config";

/**
 * Pratiqo once served pages under /fr, /en and /es. Search Console still
 * reported these old URLs as 404 on 2026-12-13 (e.g. /en/tarifs,
 * /fr/blog/…, /fr/teacher/profile/…). Each one now goes, in one hop, to the
 * page that replaced it.
 *
 * Only named families are redirected, never every /fr/* path: real pages
 * still live there (/fr/espagnol-voyage, /en/learn-spanish, …). Old
 * subject × city URLs are handled by `localDiscoveryRedirects`; subjects that
 * no longer exist (sciences, programmation, aide-aux-devoirs) stay 404 on
 * purpose.
 */
const LOCALE = ":locale(fr|en|es)";
const PAGES = ["tarifs", "become-teacher", "devenir-enseignant", "trouver-un-prof", "trouver-mon-prof", "ressources", "blog", "contact", "cafe", "francisation", "yo"];
const LEGACY_LEGAL = ["cgu", "confidentialite", "annulation", "code-de-conduite"];

export function legacyLocalePrefixRedirects() {
  return [
    { source: `/${LOCALE}/:page(${PAGES.join("|")})`, destination: `${SITE_URL}/:page`, permanent: true },
    { source: `/${LOCALE}/blog/:slug`, destination: `${SITE_URL}/blog/:slug`, permanent: true },
    { source: `/${LOCALE}/ressources/:slug`, destination: `${SITE_URL}/ressources/:slug`, permanent: true },
    { source: `/${LOCALE}/:doc(${LEGACY_LEGAL.join("|")})`, destination: `${SITE_URL}/legal/:doc`, permanent: true },
    { source: `/${LOCALE}/legal/:doc`, destination: `${SITE_URL}/legal/:doc`, permanent: true },
    // The legacy profile route then sends eligible teachers to /professeurs/[slug] or answers 404.
    { source: `/${LOCALE}/teacher/profile/:id`, destination: `${SITE_URL}/teacher/profile/:id`, permanent: true },
    // Montevideo barrio pages became the Uruguay waitlist.
    { source: `/${LOCALE}/clases/:path*`, destination: `${SITE_URL}/uy`, permanent: true },
  ];
}
