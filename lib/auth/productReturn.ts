export const YO_ACCOUNT_PATH = "/yo/mon-parcours";
export const INBOX_PATH = "/account/inbox";
export type Product = "cafe" | "yo" | "inbox";

const navigationKeys = new Set([
  "lang", "language", "salon", "roomId", "from", "yoReturn", "yoExpression", "yoMission",
  "lecon", "activite", "city", "today", "title", "demo", "step", "unit", "lesson", "activity", "mission", "liveSlug",
]);

export function productHome(value: string | null): string | null {
  if (value === "inbox") return INBOX_PATH;
  return value === "yo" || value === "cafe" ? "/" + value : null;
}

function parseProductUrl(value: unknown): URL | null {
  if (typeof value !== "string" || !value || value.length > 3000 || value.includes("\\") ||
      Array.from(value).some(c => c.charCodeAt(0) < 32)) return null;
  const rawPath = value.split(/[?#]/, 1)[0];
  // Only the inbox landing page may bypass role selection. A sign-in return
  // never carries a thread, a recipient, a nested redirect or a fragment.
  if (rawPath === INBOX_PATH) return new URL(INBOX_PATH, "https://pratiqo.invalid");
  const path = rawPath.replace(/\/$/, "");
  const legacy = path === "/student/yopratiqo";
  if (!legacy && !/^\/(?:yo|cafe)(?:\/[a-zA-Z0-9_-]+)*$/.test(path)) return null;
  const url = new URL(value, "https://pratiqo.invalid");
  url.pathname = legacy ? YO_ACCOUNT_PATH : path;
  for (const key of [...url.searchParams.keys()]) {
    if (!navigationKeys.has(key)) url.searchParams.delete(key);
  }
  if (!/^#[\w-]+$/.test(url.hash)) url.hash = "";
  return url;
}

export function productReturnPath(value: unknown): string | null {
  // The two published journeys resume through the Yo consent gate. Accept
  // exact destinations only, never as nested returns inside another product.
  if (value === "/voyages/bologne/index.html" || value === "/voyages/montevideo/index.html") return value;
  const url = parseProductUrl(value);
  if (!url) return null;
  const back = url.searchParams.get("yoReturn");
  if (back !== null) {
    const course = parseProductUrl(back);
    if (!course || productForPath(course.pathname) !== "yo" || course.searchParams.has("yoReturn")) {
      url.searchParams.delete("yoReturn");
    } else {
      url.searchParams.set("yoReturn", course.pathname + course.search + course.hash);
    }
  }
  return url.pathname + url.search + url.hash;
}

export function productForPath(path: string): Product {
  if (path.split(/[?#]/, 1)[0] === INBOX_PATH) return "inbox";
  return /^\/cafe(?:[/?#]|$)/.test(path) ? "cafe" : "yo";
}

export function productLoginHref(next: string): string {
  const target = productReturnPath(next);
  return target ? "/login?" + new URLSearchParams({ next: target }) : "/login";
}

/** The private Yo hub verifies learning consent before resuming a course. */
export function productArrivalPath(target: string): string {
  const product = productForPath(target);
  if (product === "inbox") return INBOX_PATH;
  if (product === "cafe" || target.split(/[?#]/, 1)[0] === YO_ACCOUNT_PATH) return target;
  return YO_ACCOUNT_PATH + "?" + new URLSearchParams({ reprendre: target });
}
