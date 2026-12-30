/**
 * Finished Montevideo stops, kept in the learner's account and brought back on another device.
 *
 * The lesson saved on the device is also the waiting list: it already belongs to one person
 * (./learningOwner.ts), so a stop finished offline is sent once that same account is online
 * again, and never under someone else's. Only the names of finished stops leave the device:
 * no answer, no score, no place inside a lesson.
 *
 * Bundled into public/voyages/owner.js too, so it must stay small.
 */
import { MONTEVIDEO, OWNER_KEY, signedInOwner, VISITOR, VOYAGE_SAVE, type Disk, type SignIn } from "./learningOwner";
import { montevideoStops, VOYAGE_COURSE, type MontevideoCourse } from "./spanish/montevideoStops";

/** What the account is known to have. The name contains the account, so it can stay open on a shared device. */
const SENT = "yo.montevideo.saved.v1.";
const order = (course: MontevideoCourse) => montevideoStops[course].map(([id]) => id);

function parse(disk: Disk, key: string): unknown {
  try { return JSON.parse(disk.getItem(key) ?? "null"); } catch { return null; }
}
const list = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];

/** Stops finished on this device by the person whose lessons are open. */
export function finishedStops(disk: Disk, course: MontevideoCourse): string[] {
  if (course === VOYAGE_COURSE) {
    const save = parse(disk, VOYAGE_SAVE) as { log?: Record<string, { done?: unknown } | undefined>; seals?: Record<string, unknown> } | null;
    return order(course).filter((id, i) => id === "week-1-stamp" ? !!save?.seals?.["1"] : save?.log?.["1-" + i]?.done === true);
  }
  const place = parse(disk, MONTEVIDEO.notebook) as { stop?: unknown; phase?: unknown } | null, named = list(parse(disk, MONTEVIDEO.finished));
  // Stops are played in order: everything before the current one is finished, also in saves older than the list.
  const passed = typeof place?.stop === "number" ? place.stop + (place.phase === "done" ? 1 : 0) : 0;
  return order(course).filter((id, i) => i < passed || named.includes(id));
}
/** Remember finished notebook stops by name: replaying one moves the place back, but it stays finished. */
export function rememberStops(disk: Disk, course: MontevideoCourse, ids: readonly string[]): void {
  const all = new Set([...finishedStops(disk, course), ...ids]);
  disk.setItem(MONTEVIDEO.finished, JSON.stringify(order(course).filter(id => all.has(id))));
}

export type Account = {
  disk: Disk;
  /** Who is signed in at this instant. */
  owner(): string | null;
  /** The same person with a key for the server, renewed when it can be. */
  signIn(): Promise<SignIn | null>;
  request(url: string, init: RequestInit): Promise<Response>;
};
export const browserAccount = (signIn: Account["signIn"], supabaseUrl?: string): Account => ({
  disk: localStorage, signIn, owner: () => signedInOwner(document.cookie, supabaseUrl), request: (url, init) => fetch(url, init),
});
/** The person whose lessons are open here is still the one signed in. Asked again after every wait. */
const still = ({ disk, owner }: Account, id: string) => id !== VISITOR && owner() === id && disk.getItem(OWNER_KEY) === id;
const url = "/api/yo/progress";

const sent = (disk: Disk, owner: string, course: MontevideoCourse) => list((parse(disk, SENT + owner) as Record<string, unknown> | null)?.[course]);
function setSent(disk: Disk, owner: string, course: MontevideoCourse, ids: readonly string[]) {
  // Without room to remember it, the stop is simply sent again later: the server keeps one copy.
  try { disk.setItem(SENT + owner, JSON.stringify({ ...(parse(disk, SENT + owner) as object | null), [course]: ids })); } catch { /* Full. */ }
}
/** Finished here, not yet known to be in the account. */
export const waitingStops = (disk: Disk, owner: string, course: MontevideoCourse) =>
  finishedStops(disk, course).filter(id => !sent(disk, owner, course).includes(id));

/** Send what is waiting. False when something has to be tried again. */
export async function sendStops(account: Account, course: MontevideoCourse): Promise<boolean> {
  const who = await account.signIn();
  if (!who || !still(account, who.owner)) return false;
  for (const id of waitingStops(account.disk, who.owner, course)) {
    if (!still(account, who.owner)) return false;
    const title = montevideoStops[course].find(stop => stop[0] === id)?.[1].fr;
    const response = await account.request(url, { method: "POST", keepalive: true,
      headers: { Authorization: "Bearer " + who.token, "Content-Type": "application/json" },
      body: JSON.stringify({ course_id: course, module_id: id, module_title: title, discipline: "Languages", progress_state: "completed" }) });
    if (!response.ok) return false;
    setSent(account.disk, who.owner, course, [...sent(account.disk, who.owner, course), id]);
  }
  return true;
}

/** Open here what was finished elsewhere. False when the learner is in the middle of a lesson. */
export type OpenStops = (ids: string[]) => boolean;
/** Bring this device and the account to the same finished stops. False when something has to be tried again. */
export async function syncStops(account: Account, course: MontevideoCourse, open: OpenStops): Promise<boolean> {
  const who = await account.signIn();
  if (!who || !still(account, who.owner)) return false;
  const response = await account.request(url, { headers: { Authorization: "Bearer " + who.token }, cache: "no-store" });
  if (!response.ok) return false;
  const { snapshots } = await response.json() as { snapshots?: { course_id: string; module_id: string; progress_state: string }[] };
  if (!Array.isArray(snapshots) || !still(account, who.owner)) return false;
  const known = order(course).filter(id => snapshots.some(row => row.course_id === course && row.module_id === id && row.progress_state !== "started"));
  setSent(account.disk, who.owner, course, known);
  const here = finishedStops(account.disk, course), news = known.filter(id => !here.includes(id));
  const opened = !news.length || open(news);
  return await sendStops(account, course) && opened;
}

/** Keep a page in step with the account while it is open: now, after each stop, and once back online. */
export function keepStops(account: Account, course: MontevideoCourse, open: OpenStops) {
  let running: Promise<void> | null = null, again = false, settled = false;
  const run = (): Promise<void> => {
    if (running) { again = true; return running; }
    running = (async () => {
      do { again = false; settled = await syncStops(account, course, open).catch(() => false); } while (again);
    })().finally(() => { running = null; });
    return running;
  };
  const retry = () => { if (!settled && !running) void run(); };
  window.addEventListener("online", retry);
  document.addEventListener("visibilitychange", retry);
  return { run, retry, stop() { window.removeEventListener("online", retry); document.removeEventListener("visibilitychange", retry); } };
}
