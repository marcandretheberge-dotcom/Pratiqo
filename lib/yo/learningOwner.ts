/**
 * Lessons, words and written answers are saved in the browser under names
 * shared by everyone who uses the device. Rather than change every course, the
 * open names always belong to one person: when the signed-in account changes,
 * that person's saves are put on their own shelf and the next person's come back.
 *
 * Without an account, lessons belong to one visit: the same browser session, never two hours
 * without a sign of life. The next visit starts empty, whoever it is. Only the visit going on
 * now can join an account: the first one that signs in, if the person agrees. After a no, that
 * visit is closed and the next one may be offered again. Saying yes can't prove whose older
 * answers are. Nothing here is sent to a server, and nothing is deleted: closed lessons stay
 * on the device, opened for no one.
 *
 * No imports: the standalone voyages run this same file, see scripts/build-learning-owner.mjs.
 */
export type Disk = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
export const VISITOR = "visitor";
/** Saves from before this protection. Nobody knows whose they are: kept on the device, opened for no one. */
export const UNCLAIMED = "unclaimed";
export const OWNER_KEY = "pratiqo.learning-owner.v1";
const SHELF = "pratiqo.learning-shelf.v1.", ASIDE = "pratiqo.learning-aside.v1.";
const GUEST = "pratiqo.learning-guest.v1";
const LEARNING = /^(?:yo|yopratiqo)[.:]/;
// These names already contain the account, and check it before every use.
const LABELLED = /^yo\.(?:srs\.pending|learning-home\.weekly-goal|montevideo\.saved)\.v1\./;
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

/** Who is signed in, and the key the server accepts for them. */
export type SignIn = { owner: string; token: string };
/**
 * The account in the sign-in cookie, VISITOR when signed out, or null when it cannot be read.
 * The cookie answers before the first lesson is drawn, and offline too, where asking
 * Supabase to refresh an expired session would wrongly look like a sign-out.
 * Without an address (standalone voyages), any Supabase sign-in cookie of this site counts.
 */
export const signedInOwner = (cookies: string, supabaseUrl?: string) => readSignIn(cookies, supabaseUrl)?.owner ?? null;
export function readSignIn(cookies: string, supabaseUrl = ""): SignIn | null {
  const visitor = { owner: VISITOR, token: "" };
  try {
    const jar = new Map(cookies.split(/;\s*/).map(pair => {
      const at = pair.indexOf("=");
      return [pair.slice(0, at), pair.slice(at + 1)] as const;
    }).filter(([key]) => /^sb-[\w-]+-auth-token(?:\.\d+)?$/.test(key)));
    const name = supabaseUrl ? "sb-" + new URL(supabaseUrl).hostname.split(".")[0] + "-auth-token"
      : [...jar.keys()][0]?.replace(/\.\d+$/, "");
    if (!name) return visitor;
    let raw = jar.get(name) ?? "";
    if (!raw) for (let i = 0; jar.has(name + "." + i); i++) raw += jar.get(name + "." + i);
    if (!raw) return visitor;
    raw = decodeURIComponent(raw);
    const session = JSON.parse(raw.startsWith("base64-") ? decode(raw.slice(7)) : raw) as { access_token?: string } | null;
    const token = session?.access_token ?? "", claims = JSON.parse(decode(token.split(".")[1])) as { sub?: unknown; is_anonymous?: unknown };
    if (typeof claims.sub !== "string" || !/^[\w-]{8,64}$/.test(claims.sub)) return null;
    return claims.is_anonymous === true ? visitor : { owner: claims.sub, token };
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
export const MONTEVIDEO = { notebook: "yo:montevideo:audio-notebook:v1", finished: "yo:montevideo:finished-stops:v1", arrival: "yo.es.montevideo.arrival.v1",
  trip: "yopratiqo:uruguay-trip-pilot:v1", games: "yopratiqo:tap-game:v1:" } as const;
export const VOYAGE_SAVE = "yopratiqo.public.montevideo.1";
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
    if (VOYAGE.test(key)) return count(Object.values<{ i: number }>(save.log).reduce((steps, day) => steps + day.i, 0));
    if (key === MONTEVIDEO.finished) return Array.isArray(save) ? save.length : -1;
    if (key === MONTEVIDEO.trip) return save.visited.length + save.stamped.length;
    if (key === MONTEVIDEO.notebook) {
      const phase = NOTEBOOK_PHASES.indexOf(save.phase);
      return phase < 0 ? -1 : count(save.stop) * NOTEBOOK_PHASES.length + phase;
    }
    return null;
  } catch { return VOYAGE.test(key) || key.startsWith(MONTEVIDEO.games) || Object.values<string>(MONTEVIDEO).includes(key) ? -1 : null; }
}

type Step = { i: number; done?: boolean };
type Voyage = { week: number } & Partial<Record<"log" | "tests" | "seals" | "cards" | "pairs", Record<string, unknown>>>;
/**
 * Two saves of one voyage become one. Each day, and each quiz, keeps the copy that goes further; every stamp
 * stays, even when both people did the same days. Equal: the account's own words stay.
 */
function joinVoyages(account: string, visitor: string): string {
  const save = JSON.parse(account) as Voyage, theirs = JSON.parse(visitor) as Voyage;
  for (const part of ["log", "seals", "tests", "cards", "pairs"] as const) {
    for (const [name, value] of Object.entries(theirs[part] ?? {})) {
      const own = save[part]?.[name], steps = value as Step;
      // A stamp ends its quiz.
      if (part === "tests" && save.seals?.[name]) continue;
      const further = part === "log" || part === "tests" ? steps.i > (own as Step)?.i || !!steps.done && !(own as Step)?.done : false;
      if (own === undefined || further) (save[part] ??= {})[name] = value;
    }
  }
  if (theirs.week > save.week) save.week = theirs.week;
  const joined = JSON.stringify(save);
  return joined === JSON.stringify(JSON.parse(account)) ? account : joined;
}
/** What opens when an account and a visit both have this save, where that is certain. Otherwise null: the account's copy stays open. */
export function joinSaves(key: string, account: string, visitor: string): string | null {
  const mine = reached(key, account), theirs = reached(key, visitor);
  if (mine === null || theirs === null) return null;
  if (key === MONTEVIDEO.finished && mine >= 0 && theirs >= 0) {
    // Finished stops add up, whoever went further.
    const own = JSON.parse(account) as unknown[], all = [...new Set([...own, ...JSON.parse(visitor) as unknown[]])];
    return all.length > own.length ? JSON.stringify(all) : account;
  }
  return VOYAGE.test(key) && mine >= 0 && theirs >= 0 ? joinVoyages(account, visitor) : theirs > mine ? visitor : account;
}

const shelfOf = (owner: string) => SHELF + owner + ".";
const onShelf = (disk: Disk, owner: string) => names(disk).filter(name => name.startsWith(shelfOf(owner)))
  .map(name => ({ name, key: name.slice(shelfOf(owner).length), saved: disk.getItem(name) ?? "" }));

/** Open one shelved save for `owner`. When both exist, they are joined or the further one opens. A copy that doesn't open as it was is kept aside. */
function open(disk: Disk, owner: string, { name, key, saved }: { name: string; key: string; saved: string }, mineIsShelved: boolean) {
  const current = disk.getItem(key);
  if (current === null || current === saved) return void rename(disk, name, key, saved);
  const mine = mineIsShelved ? saved : current, other = mineIsShelved ? current : saved;
  const best = joinSaves(key, mine, other) ?? mine;
  for (const spare of [mine, other].filter(copy => copy !== best)) {
    let aside = ASIDE + owner + "." + key;
    while (![null, spare].includes(disk.getItem(aside))) aside += "+";
    try { disk.setItem(aside, spare); } catch { return; }
  }
  rename(disk, name, key, best);
}

export type Settled = "ready" | "full";
/** Give the open saves to `owner`. Safe to repeat: an interrupted change is completed by the next call. */
export function settleLearningOwner(disk: Disk, owner: string): Settled {
  const current = disk.getItem(OWNER_KEY) ?? UNCLAIMED;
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

// The visit without an account that the visitor's lessons belong to: its browser session, its last
// sign of life, and the account that was asked about them. No session: that visit is over.
// Also what the person was already told (./guestVisit.ts), so that it is said once per visit.
type Told = { notice: boolean; offer: "" | "due" | "done" };
type Guest = { session: string; at: number; asked: string } & Told;
const newGuest = (session = "", at = 0): Guest => ({ session, at, asked: "", notice: false, offer: "" });
const MINUTE = 60 * 1000, SESSION = 120 * MINUTE;
function readGuest(disk: Disk): Guest {
  try {
    const { session, at, asked, notice, offer } = JSON.parse(disk.getItem(GUEST) ?? "") as Record<string, unknown>;
    if (typeof session === "string" && typeof at === "number" && typeof asked === "string")
      return { session, at, asked, notice: notice === true, offer: offer === "due" || offer === "done" ? offer : "" };
  } catch { /* Nothing noted. */ }
  return newGuest();
}
const writeGuest = (disk: Disk, guest: Guest) => disk.setItem(GUEST, JSON.stringify(guest));
const ongoing = (guest: Guest, session: string, now: number, limit = SESSION) =>
  session !== "" && guest.session === session && now >= guest.at && now - guest.at < limit;

/** Put a visit that is over on a shelf of its own, which nobody opens. False when the device is too full. */
function closeVisit(disk: Disk, now: number): boolean {
  const shelf = shelfOf(VISITOR), visible = disk.getItem(OWNER_KEY) === VISITOR;
  for (const name of names(disk)) {
    const key = name.startsWith(shelf) ? name.slice(shelf.length) : visible && isPersonalSave(name) ? name : null;
    if (key === null) continue;
    let to = shelfOf("closed-" + now.toString(36)) + key;
    while (disk.getItem(to) !== null) to += "+";
    if (!rename(disk, name, to, disk.getItem(name) ?? "")) return false;
  }
  return true;
}
/** Someone without an account opens a page: the visit goes on, or the previous one closes and a new one begins empty. */
export function noteGuest(disk: Disk, session: string, now = Date.now(), limit = SESSION): Settled {
  const guest = readGuest(disk);
  if (ongoing(guest, session, now, limit)) writeGuest(disk, { ...guest, at: now });
  // Only when everything is put away may the next visit begin. An interrupted change is completed by the next call.
  else if (closeVisit(disk, now)) writeGuest(disk, newGuest(session, now));
  else return "full";
  return "ready";
}
/** Is the visit still going on? `here`: the person just did something, so it goes on from now. */
export function stillVisiting(disk: Disk, session: string, here: boolean, now = Date.now()): boolean {
  const guest = readGuest(disk);
  if (!ongoing(guest, session, now)) return false;
  if (here && now - guest.at >= MINUTE) writeGuest(disk, { ...guest, at: now });
  return true;
}

function sealOf(disk: Disk): string {
  let hash = 5381, size = 0;
  for (const { key, saved } of onShelf(disk, VISITOR).filter(save => isProgress(save.key, save.saved)).sort((a, b) => a.key < b.key ? -1 : 1)) {
    for (const char of key + "\n" + saved + "\n") { hash = (hash * 33 ^ (char.codePointAt(0) ?? 0)) >>> 0; size++; }
  }
  return size ? size + "-" + hash.toString(36) : "";
}
/** The lessons this account may be asked about, as a mark that changes whenever they do. Usually null. */
export function guestOffer(disk: Disk, owner: string, session: string, now = Date.now()): string | null {
  if (owner === VISITOR || disk.getItem(OWNER_KEY) !== owner) return null;
  const guest = readGuest(disk);
  if (!ongoing(guest, session, now) || guest.asked && guest.asked !== owner) return null;
  const seal = sealOf(disk);
  // The next account to sign in during this visit is not asked.
  if (seal && !guest.asked) writeGuest(disk, { ...guest, asked: owner });
  return seal || null;
}

/** No: this visit is over, and its lessons are closed for everyone. The next visit is a new one, with its own question. */
export function declineGuest(disk: Disk, owner: string, now = Date.now()): void {
  if (disk.getItem(OWNER_KEY) !== owner) return;
  writeGuest(disk, newGuest());
  closeVisit(disk, now);
}
/** The person said yes. Does nothing if the account, the visit or the lessons they were asked about changed meanwhile. */
export function addGuestLessons(disk: Disk, owner: string, offer: string, session: string, now = Date.now()): boolean {
  if (guestOffer(disk, owner, session, now) !== offer) return false;
  for (const save of onShelf(disk, VISITOR)) open(disk, owner, save, false);
  // A full device can leave some behind: they close with the visit.
  declineGuest(disk, owner, now);
  return true;
}
/** Films, map position and unfinished tests are kept by this tab alone, and follow the same answer. */
export function addGuestTab(tab: Disk, owner: string): void {
  if (tab.getItem(OWNER_KEY) === owner) for (const save of onShelf(tab, VISITOR)) open(tab, owner, save, false);
}

/** The browser session a visitor is in. It ends with the browser, unless that one reopens its last session, or once they answer. */
export const GUEST_COOKIE = "pratiqo_guest";
export const guestSession = (cookies: string) => new RegExp("(?:^|;\\s*)" + GUEST_COOKIE + "=([\\w-]{8,64})").exec(cookies)?.[1] ?? "";
export const guestCookie = (session: string, secure: boolean) =>
  GUEST_COOKIE + "=" + session + "; Path=/; SameSite=Lax" + (secure ? "; Secure" : "") + (session ? "" : "; Max-Age=0");

const personOf = (owner: string) => owner === VISITOR ? VISITOR + " " + guestSession(document.cookie) : owner;
/** Whose lessons may be open now: an account, or one visit without an account. Null when the sign-in cannot be read. */
export function personNow(supabaseUrl?: string): string | null {
  const owner = signedInOwner(document.cookie, supabaseUrl);
  return owner && personOf(owner);
}

export type Visit = { owner: string; person: string; saves: Settled; offer: string | null };
/** Everything a page does before it reads a lesson. */
export function openLessons(supabaseUrl?: string): Visit {
  // An unreadable sign-in counts as signed out: the account's lessons wait on its shelf.
  const owner = signedInOwner(document.cookie, supabaseUrl) ?? VISITOR, now = Date.now();
  let saves: Settled = "ready", offer: string | null = null;
  const attempt = (work: () => void) => {
    // Without any storage there is nothing to separate. With some, nobody's lessons open half sorted.
    try { work(); } catch { try { if (localStorage.length) saves = "full"; } catch { /* No storage. */ } }
  };
  attempt(() => {
    if (owner === VISITOR) {
      if (!stillVisiting(localStorage, guestSession(document.cookie), true, now)) {
        // Only chance: it says nothing about the person or the time.
        const session = crypto.getRandomValues(new Uint32Array(4)).join("-");
        document.cookie = guestCookie(session, location.protocol === "https:");
      }
      saves = noteGuest(localStorage, guestSession(document.cookie), now);
    }
    if (saves === "ready") saves = settleLearningOwner(localStorage, owner);
    if (saves === "ready") offer = guestOffer(localStorage, owner, guestSession(document.cookie), now);
  });
  attempt(() => {
    // What this tab keeps follows its own visit, even if another tab began a new one meanwhile.
    if (noteGuest(sessionStorage, guestSession(document.cookie), now, Infinity) === "full" || settleLearningOwner(sessionStorage, owner) === "full") saves = "full";
  });
  return { owner, person: personOf(owner), saves, offer };
}
export function answerOffer(visit: Visit, add: boolean, supabaseUrl?: string): void {
  // The account may have changed in another tab while the question was open.
  if (!visit.offer || signedInOwner(document.cookie, supabaseUrl) !== visit.owner) return;
  try {
    if (!add) declineGuest(localStorage, visit.owner);
    // The lessons changed after the question: it is asked again.
    else if (!addGuestLessons(localStorage, visit.owner, visit.offer, guestSession(document.cookie))) return;
    else addGuestTab(sessionStorage, visit.owner);
  } catch { return; /* Nothing was decided: same. */ }
  document.cookie = guestCookie("", location.protocol === "https:");
}
/** What this visit was already told. Without storage, every page starts over. */
export function guestTold(): Told {
  try { return readGuest(localStorage); } catch { return newGuest(); }
}
/** What was said stays said until the visit ends. Another tab, still showing an earlier page, can't take back an answer. */
export function tellGuest(told: Partial<Told>): void {
  try {
    const guest = readGuest(localStorage);
    if (guest.session) writeGuest(localStorage, { ...guest, notice: guest.notice || told.notice === true, offer: guest.offer === "done" ? "done" : told.offer || guest.offer });
  } catch { /* No storage. */ }
}
/** « Terminer ma visite »: closes this visit now, exactly as time would have. Nothing is sent, and nothing is deleted. */
export function endVisit(visit: Visit, supabaseUrl?: string): void {
  // Someone signed in meanwhile, in another tab: their lessons are not this visit's to close.
  if (visit.owner !== VISITOR || personNow(supabaseUrl) !== visit.person) return;
  // On a full device the rest is put away by the next page, before it opens anything.
  for (const disk of [() => localStorage, () => sessionStorage]) try { declineGuest(disk(), VISITOR); } catch { /* No storage. */ }
  document.cookie = guestCookie("", location.protocol === "https:");
}
/** Calls `over` once the lessons on screen no longer belong to the person in front of it. Returns how to stop. */
export function watchPerson(visit: Visit, supabaseUrl: string | undefined, over: () => void): () => void {
  // Empty for an account, and where cookies are refused: that visit lasts as long as the page.
  const session = visit.owner === VISITOR && visit.saves === "ready" ? visit.person.slice(VISITOR.length + 1) : "";
  const check = (here: boolean) => {
    const now = personNow(supabaseUrl);
    if (now && now !== visit.person) return over();
    try { if (session && localStorage.length && !stillVisiting(localStorage, session, here)) over(); } catch { /* No storage. */ }
  };
  const look = () => check(false), act = () => check(true);
  // Another tab moving the saves away: check before a lesson here reacts to it.
  window.addEventListener("storage", look, true);
  // Coming back, or touching the page: check first, then count it as a sign of life.
  const signs = [[window, "pageshow"], [window, "focus"], [document, "visibilitychange"], [window, "pointerdown"], [window, "keydown"]] as const;
  for (const [target, name] of signs) target.addEventListener(name, act, true);
  // A page left open closes by itself.
  const clock = setInterval(look, MINUTE);
  look();
  return () => {
    window.removeEventListener("storage", look, true);
    for (const [target, name] of signs) target.removeEventListener(name, act, true);
    clearInterval(clock);
  };
}

export const QUESTION = {
  fr: {
    question: ["Continuer ton apprentissage?", "Tu as commencé un parcours sur cet appareil. Veux-tu l’ajouter à ton compte?", "Ajouter ma progression", "Continuer sans importer"],
    account: "Compte : ", note: "Pour l’instant, la plus grande partie de ta progression reste sur cet appareil.",
    offline: "C’est noté. Ta progression s’ouvrira dès que tu seras de nouveau en ligne.",
    full: "Cet appareil n’a plus d’espace pour séparer tes leçons de celles de la personne précédente. Libère de l’espace, puis recharge la page.",
  },
  en: {
    question: ["Continue your learning?", "You started a course on this device. Do you want to add it to your account?", "Add my progress", "Continue without importing"],
    account: "Account: ", note: "For now, most of your progress stays on this device.",
    offline: "Got it. Your progress will open as soon as you’re back online.",
    full: "This device is out of space, so we can’t keep your lessons separate from the previous person’s. Free up some space, then reload the page.",
  },
  es: {
    question: ["¿Continuar tu aprendizaje?", "Empezaste un curso en este dispositivo. ¿Quieres añadirlo a tu cuenta?", "Añadir mi progreso", "Continuar sin importar"],
    account: "Cuenta: ", note: "Por ahora, la mayor parte de tu progreso se queda en este dispositivo.",
    offline: "Listo. Tu progreso se abrirá en cuanto vuelvas a estar en línea.",
    full: "Este dispositivo no tiene espacio para separar tus lecciones de las de la persona anterior. Libera espacio y vuelve a cargar la página.",
  },
} as const;
