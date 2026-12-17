/**
 * The 82 URLs Search Console reported as 404 on 2026-12-13 were all old
 * /fr, /en, /es or /tuteurs-prive addresses. Each one must either reach its
 * replacement in one 308, or stay 404 when the subject no longer exists.
 * Matching uses Next's own path-to-regexp, so no server is needed.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { legacyLocalePrefixRedirects } from "../../lib/seo/legacyLocalePrefixRedirects";
import { localDiscoveryRedirects } from "../../lib/seo/localDiscoveryRedirects";

const requireFromRoot = createRequire(path.join(process.cwd(), "package.json"));
const { match, compile } = requireFromRoot("next/dist/compiled/path-to-regexp") as {
  match: (source: string) => (pathname: string) => false | { params: Record<string, string | string[]> };
  compile: (destination: string) => (params: Record<string, string | string[]>) => string;
};

const rules = [...localDiscoveryRedirects(), ...legacyLocalePrefixRedirects()];
const SITE = "https://www.pratiqo.ca";

/** First matching rule, as Next applies them in order. */
function redirectFor(pathname: string): string | null {
  for (const rule of rules) {
    const found = match(rule.source)(pathname);
    if (found) return compile(rule.destination.replace(SITE, ""))(found.params);
  }
  return null;
}

test("old prefixed pages reach their replacement in one permanent hop", () => {
  const expected: Record<string, string> = {
    "/en/tarifs": "/tarifs",
    "/es/tarifs": "/tarifs",
    "/es/become-teacher": "/become-teacher",
    "/fr/devenir-enseignant": "/devenir-enseignant",
    "/fr/trouver-un-prof": "/trouver-un-prof",
    "/fr/blog/donner-cours-prives-quebec": "/blog/donner-cours-prives-quebec",
    "/es/blog/maths-secondaire-4-aide": "/blog/maths-secondaire-4-aide",
    "/fr/annulation": "/legal/annulation",
    "/fr/teacher/profile/405e8304-3bc5-4691-bc06-ef09fe0c0356": "/teacher/profile/405e8304-3bc5-4691-bc06-ef09fe0c0356",
    "/fr/clases/montevideo/malvin": "/uy",
    "/en/clases/montevideo/malvin": "/uy",
    "/fr/cours/francais/shawinigan": "/cours/francais/shawinigan",
    "/fr/tuteurs-prive/montreal": "/tuteurs/montreal",
    "/tuteurs-prive/laval": "/tuteurs/laval",
  };
  for (const [from, to] of Object.entries(expected)) assert.equal(redirectFor(from), to, from);
  assert.ok(rules.every(rule => rule.permanent));
});

test("real pages under /fr and /en are never redirected, and removed subjects stay 404", () => {
  for (const real of ["/fr/espagnol-voyage", "/fr/apprendre-espagnol", "/fr/espagnol-republique-dominicaine", "/en/learn-spanish", "/en/spanish-for-travel", "/en/dominican-republic-spanish"]) {
    assert.equal(redirectFor(real), null, real);
  }
  for (const gone of ["/fr/cours/sciences/rouyn-noranda", "/en/cours/programmation/brossard", "/en/cours/aide-aux-devoirs/repentigny", "/fr/unknown-page"]) {
    assert.equal(redirectFor(gone), null, gone);
  }
});
