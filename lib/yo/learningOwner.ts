/**
 * Lessons, words and written answers are saved in the browser under names
 * shared by everyone who uses the device. Rather than change every course, the
 * open names always belong to one person: when the signed-in account changes,
 * that person's saves are put on their own shelf and the next person's come back.
 *
 * Lessons made without an account never join one by themselves: the person is
 * asked, and until they agree those lessons stay closed on the visitor's shelf.
 * Nothing here is sent to a server, and nothing is deleted.
 *
 * No imports: the standalone voyages run this same file, see scripts/build-learning-owner.mjs.
 */
export type Disk = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
export const VISITOR = "visitor";
/** Saves from before this protection, found while someone was signed in. Nobody knows whose they are. */
export const UNCLAIMED = "unclaimed";
export const OWNER_KEY = "pratiqo.learning-owner.v1";
const SHELF = "pratiqo.learning-shelf.v1.", ASIDE = "pratiqo.learning-aside.v1.";
const GUEST = "pratiqo.learning-guest.v1", DECLINED = "pratiqo.learning-declined.v1.";
const LEARNING = /^(?:yo|yopratiqo)[.:]/;
// These names already contain the account, and check it before every use.
const LABELLED = /^yo\.(?:srs\.pending|learning-home\.weekly-goal)\.v1\./;
// Sound, vibration and reading comfort belong to the device, not to a person.
const DEVICE = new Set(["yopratiqo.audio.muted", "yopratiqo.audio.effects-volume.v1", "yopratiqo.haptics.enabled",
  "yo.read-instead-of-listen.v1", "yo.practice.auto-next.v1", "yo.italian.ambience.v1"]);
export const isPersonalSave = (key: string) => LEARNING.test(key) && !LABELLED.test(key) && !DEVICE.has(key);
// Written by only opening a page: films seen, map position, last page. Not worth a question.
const SCENERY = /^yo(?:pratiqo)?[.:](?:cinema|departure|map-view|study\.last|travel\.last-place|learning-home\.language|shared-intro\.epoch|italian\.interest-selection|(?:italian|japanese):yoppo-preferences)[.:]/;
// The rest of these saves is a position on the page.
const STAMPS = new Set(["version", "resetAt", "updatedAt", "resume", "resumeUpdatedAt"]);
const INSIDE: [RegExp, string[]][] = [[/^yo\.course-session\./, ["typedResponses", "solved", "wrong"]], [/^yo\.onboarding-draft\./, ["answers", "interests", "customText"]]];
/** False when a course was opened but nothing was done in it. In doubt, true: asking costs less than hiding progress. */
export function isProgress(key: string, raw: string): boolean {
  if (SCENERY.test(key)) return false;
  try {
    const save = JSON.parse(raw) as unknown;
    if (!save || typeof save !== "object") return true;
    const inside = INSIDE.find(([name]) => name.test(key))?.[1];
    if (inside) {
      const session = ("state" in save ? save.state : save) as Record<string, unknown>;
      return inside.some(name => { const value = session[name]; return value && typeof value === "object" ? Object.keys(value).length > 0 : !!value; });
    }
    const parts = Object.entries(save).filter(([name]) => !STAMPS.has(name)).map(([, value]) => value as unknown);
    return parts.length === 0 || parts.some(value => !value || typeof value !== "object" || Object.keys(value).length > 0);
  } catch { return true; }
}

const decode = (value: string) => new TextDecoder().decode(Uint8Array.from(
  atob(value.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0)));

/**
 * The account in the sign-in cookie, VISITOR when signed out, or null when it cannot be read.
 * The cookie answers before the first lesson is drawn, and offline too, where asking
 * Supabase to refresh an expired session would wrongly look like a sign-out.
 * Without an address (standalone voyages), any Supabase sign-in cookie of this site counts.
 */
export function signedInOwner(cookies: string, supabaseUrl = ""): string | null {
  try {
    const jar = new Map(cookies.split(/;\s*/).map(pair => {
      const at = pair.indexOf("=");
      return [pair.slice(0, at), pair.slice(at + 1)] as const;
    }).filter(([key]) => /^sb-[\w-]+-auth-token(?:\.\d+)?$/.test(key)));
    const name = supabaseUrl ? "sb-" + new URL(supabaseUrl).hostname.split(".")[0] + "-auth-token"
      : [...jar.keys()][0]?.replace(/\.\d+$/, "");
    if (!name) return VISITOR;
    let raw = jar.get(name) ?? "";
    if (!raw) for (let i = 0; jar.has(name + "." + i); i++) raw += jar.get(name + "." + i);
    if (!raw) return VISITOR;
    raw = decodeURIComponent(raw);
    const session = JSON.parse(raw.startsWith("base64-") ? decode(raw.slice(7)) : raw) as { access_token?: string } | null;
    const claims = JSON.parse(decode((session?.access_token ?? "").split(".")[1])) as { sub?: unknown; is_anonymous?: unknown };
    if (typeof claims.sub !== "string" || !/^[\w-]{8,64}$/.test(claims.sub)) return null;
    return claims.is_anonymous === true ? VISITOR : claims.sub;
  } catch { return null; }
}

const names = (disk: Disk) => Array.from({ length: disk.length }, (_, i) => disk.key(i)).filter((key): key is string => key !== null);

/** Rename one save. On a full device the old name is freed first; a failed rename changes nothing. */
function rename(disk: Disk, from: string, to: string, value: string): boolean {
  try { disk.setItem(to, value); disk.removeItem(from); return true; } catch { /* Full: free the old copy first. */ }
  const previous = disk.getItem(from);
  disk.removeItem(from);
  try { disk.setItem(to, value); return true; } catch {
    if (previous !== null) disk.setItem(from, previous);
    return false;
  }
}

// Kept here so that every YoPratiqo page doesn't load the whole course; a test compares them with it.
export const MONTEVIDEO = { notebook: "yo:montevideo:audio-notebook:v1", arrival: "yo.es.montevideo.arrival.v1",
  trip: "yopratiqo:uruguay-trip-pilot:v1", games: "yopratiqo:tap-game:v1:" } as const;
/** The standalone voyages of Bologna and Montevideo. */
export const VOYAGE = /^yopratiqo\.public\.(?:bologne|montevideo)\.1$/;
export const NOTEBOOK_PHASES: readonly unknown[] = ["welcome", "guide", "practice", "fact1", "fact2", "quiz", "done"];
const count = (value: unknown) => typeof value === "number" && Number.isInteger(value) ? value : -1;

/** How far a save goes, -1 when it is damaged, or null for lessons that cannot be compared this simply. */
function reached(key: string, raw: string): number | null {
  try {
    const save = JSON.parse(raw);
    if (key.startsWith(MONTEVIDEO.games)) return count(save.position);
    if (key === MONTEVIDEO.arrival) return count(save.step);
    if (VOYAGE.test(key)) return Object.values<{ i: number }>(save.log).reduce((steps, day) => steps + day.i, 0);
    if (key === MONTEVIDEO.trip) return save.visited.length + save.stamped.length;
    if (key === MONTEVIDEO.notebook) {
      const phase = NOTEBOOK_PHASES.indexOf(save.phase);
      return phase < 0 ? -1 : count(save.stop) * NOTEBOOK_PHASES.length + phase;
    }
    return null;
  } catch { return VOYAGE.test(key) || key.startsWith(MONTEVIDEO.games) || Object.values<string>(MONTEVIDEO).includes(key) ? -1 : null; }
}

/** The save that is further along, where that is certain. Otherwise null: the account's copy stays open. */
export function furtherSave(key: string, account: string, visitor: string): string | null {
  const mine = reached(key, account), theirs = reached(key, visitor);
  return mine === null || theirs === null ? null : theirs > mine ? visitor : account;
}

const shelfOf = (owner: string) => SHELF + owner + ".";
const onShelf = (disk: Disk, owner: string) => names(disk).filter(name => name.startsWith(shelfOf(owner)))
  .map(name => ({ name, key: name.slice(shelfOf(owner).length), saved: disk.getItem(name) ?? "" }));

/** Open one shelved save for `owner`. When both exist, the further one opens and the other is kept aside. */
function open(disk: Disk, owner: string, { name, key, saved }: { name: string; key: string; saved: string }, mineIsShelved: boolean) {
  const current = disk.getItem(key);
  if (current === null || current === saved) return void rename(disk, name, key, saved);
  const mine = mineIsShelved ? saved : current, other = mineIsShelved ? current : saved;
  const best = furtherSave(key, mine, other) ?? mine;
  const spare = best === mine ? other : mine;
  let aside = ASIDE + owner + "." + key;
  while (![null, spare].includes(disk.getItem(aside))) aside += "+";
  try { disk.setItem(aside, spare); } catch { return; }
  rename(disk, name, key, best);
}

export type Settled = "ready" | "full";
/** Give the open saves to `owner`. Safe to repeat: an interrupted change is completed by the next call. */
export function settleLearningOwner(disk: Disk, owner: string): Settled {
  const current = disk.getItem(OWNER_KEY) ?? (owner === VISITOR ? VISITOR : UNCLAIMED);
  if (current !== owner) {
    // Only when everything is put away may the next person's lessons open.
    for (const key of names(disk).filter(isPersonalSave)) {
      if (!rename(disk, key, shelfOf(current) + key, disk.getItem(key) ?? "")) return "full";
    }
  }
  disk.setItem(OWNER_KEY, owner);
  for (const save of onShelf(disk, owner)) open(disk, owner, save, true);
  return "ready";
}

/** A visitor is here: remember in which browser session these lessons began. */
export function noteGuest(disk: Disk, session: string, now = Date.now()): void {
  const begun = names(disk).some(key => isPersonalSave(key) && isProgress(key, disk.getItem(key) ?? ""));
  disk.setItem(GUEST, JSON.stringify({ session: begun ? readGuest(disk).session : session, at: now }));
}
function readGuest(disk: Disk): { session: string; at: number } {
  try {
    const guest = JSON.parse(disk.getItem(GUEST) ?? "") as { session?: unknown; at?: unknown };
    if (typeof guest.session === "string" && typeof guest.at === "number") return { session: guest.session, at: guest.at };
  } catch { /* Nothing noted: the lessons are older. */ }
  return { session: "", at: 0 };
}

/** Lessons made without an account that this person may choose to add. `seal` changes whenever they do. */
export type GuestOffer = { from: typeof VISITOR | typeof UNCLAIMED; recent: boolean; seal: string };
const SESSION = 2 * 60 * 60 * 1000;
function sealOf(disk: Disk, from: string): string {
  let hash = 5381, size = 0;
  for (const { key, saved } of onShelf(disk, from).filter(save => isProgress(save.key, save.saved)).sort((a, b) => a.key < b.key ? -1 : 1)) {
    for (const char of key + "\n" + saved + "\n") { hash = (hash * 33 ^ (char.codePointAt(0) ?? 0)) >>> 0; size++; }
  }
  return size ? size + "-" + hash.toString(36) : "";
}
export function guestOffer(disk: Disk, owner: string, session: string, now = Date.now()): GuestOffer | null {
  if (owner === VISITOR || disk.getItem(OWNER_KEY) !== owner) return null;
  for (const from of [VISITOR, UNCLAIMED] as const) {
    const seal = sealOf(disk, from);
    if (!seal || disk.getItem(DECLINED + owner + "." + from) === seal) continue;
    const guest = readGuest(disk), age = now - guest.at;
    return { from, seal, recent: from === VISITOR && session !== "" && guest.session === session && age >= 0 && age < SESSION };
  }
  return null;
}

/** Keep these lessons closed for this account; they are asked about again only if they change. */
export function declineGuest(disk: Disk, owner: string, offer: GuestOffer): void {
  disk.setItem(DECLINED + owner + "." + offer.from, offer.seal);
}
/** The person said yes. Does nothing if the account, or the lessons they were asked about, changed meanwhile. */
export function addGuestLessons(disk: Disk, owner: string, offer: GuestOffer): boolean {
  if (disk.getItem(OWNER_KEY) !== owner || sealOf(disk, offer.from) !== offer.seal) return false;
  for (const save of onShelf(disk, offer.from)) open(disk, owner, save, false);
  // A full device can leave some behind: keep them closed rather than ask in a loop.
  const left = sealOf(disk, offer.from);
  if (left) declineGuest(disk, owner, { ...offer, seal: left });
  return true;
}
/** Films, map position and unfinished tests are kept by this tab alone, and follow the same answer. */
export function addGuestTab(tab: Disk, owner: string, from: GuestOffer["from"]): void {
  if (tab.getItem(OWNER_KEY) === owner) for (const save of onShelf(tab, from)) open(tab, owner, save, false);
}

/** The browser session a visitor is in. It ends when the browser closes, or once they answer. */
export const GUEST_COOKIE = "pratiqo_guest";
export const guestSession = (cookies: string) => new RegExp("(?:^|;\\s*)" + GUEST_COOKIE + "=([\\w-]{8,64})").exec(cookies)?.[1] ?? "";
export const guestCookie = (session: string, secure: boolean) =>
  GUEST_COOKIE + "=" + session + "; Path=/; SameSite=Lax" + (secure ? "; Secure" : "") + (session ? "" : "; Max-Age=0");

export type Visit = { owner: string; saves: Settled; offer: GuestOffer | null };
/** Everything a page does before it reads a lesson. */
export function openLessons(supabaseUrl?: string): Visit {
  // An unreadable sign-in counts as signed out: the account's lessons wait on its shelf.
  const owner = signedInOwner(document.cookie, supabaseUrl) ?? VISITOR;
  let saves: Settled = "ready", offer: GuestOffer | null = null;
  try {
    saves = settleLearningOwner(localStorage, owner);
    let session = guestSession(document.cookie);
    if (owner !== VISITOR) offer = saves === "ready" ? guestOffer(localStorage, owner, session) : null;
    else {
      if (!session) {
        session = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
        document.cookie = guestCookie(session, location.protocol === "https:");
      }
      noteGuest(localStorage, guestSession(document.cookie));
    }
  } catch { /* No storage on this device: nothing to separate. */ }
  try { settleLearningOwner(sessionStorage, owner); } catch { /* Same. */ }
  return { owner, saves, offer };
}
export function answerOffer(visit: Visit, add: boolean, supabaseUrl?: string): void {
  // The account may have changed in another tab while the question was open.
  if (!visit.offer || signedInOwner(document.cookie, supabaseUrl) !== visit.owner) return;
  try {
    if (!add) declineGuest(localStorage, visit.owner, visit.offer);
    else if (addGuestLessons(localStorage, visit.owner, visit.offer)) addGuestTab(sessionStorage, visit.owner, visit.offer.from);
  } catch { /* Nothing was changed; the question comes back on the next visit. */ }
  document.cookie = guestCookie("", location.protocol === "https:");
}

export const QUESTION = {
  fr: {
    recent: ["Continuer ton apprentissage?", "Tu as commencé un parcours sur cet appareil. Veux-tu l’ajouter à ton compte?", "Ajouter ma progression", "Continuer sans importer"],
    older: ["Ces leçons sont-elles à toi?", "Des leçons plus anciennes sont enregistrées sur cet appareil. Nous ne savons pas à qui elles sont, et elles peuvent contenir des réponses écrites. Ajoute-les seulement si c’est toi qui les as faites.", "Oui, les ajouter à mon compte", "Non, continuer sans elles"],
    account: "Compte : ", note: "Pour l’instant, ta progression reste sur cet appareil.",
    offline: "C’est noté. Ta progression s’ouvrira dès que tu seras de nouveau en ligne.",
    full: "Cet appareil n’a plus d’espace pour séparer tes leçons de celles de la personne précédente. Libère de l’espace, puis recharge la page.",
  },
  en: {
    recent: ["Continue your learning?", "You started a course on this device. Do you want to add it to your account?", "Add my progress", "Continue without importing"],
    older: ["Are these lessons yours?", "Older lessons are saved on this device. We don’t know whose they are, and they may include written answers. Add them only if you did them yourself.", "Yes, add them to my account", "No, continue without them"],
    account: "Account: ", note: "For now, your progress stays on this device.",
    offline: "Got it. Your progress will open as soon as you’re back online.",
    full: "This device is out of space, so we can’t keep your lessons separate from the previous person’s. Free up some space, then reload the page.",
  },
  es: {
    recent: ["¿Continuar tu aprendizaje?", "Empezaste un curso en este dispositivo. ¿Quieres añadirlo a tu cuenta?", "Añadir mi progreso", "Continuar sin importar"],
    older: ["¿Estas lecciones son tuyas?", "Hay lecciones anteriores guardadas en este dispositivo. No sabemos de quién son y pueden contener respuestas escritas. Añádelas solo si las hiciste tú.", "Sí, añadirlas a mi cuenta", "No, continuar sin ellas"],
    account: "Cuenta: ", note: "Por ahora, tu progreso se queda en este dispositivo.",
    offline: "Listo. Tu progreso se abrirá en cuanto vuelvas a estar en línea.",
    full: "Este dispositivo no tiene espacio para separar tus lecciones de las de la persona anterior. Libera espacio y vuelve a cargar la página.",
  },
} as const;
