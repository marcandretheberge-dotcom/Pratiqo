// Finished Montevideo stops, from the lesson on the device to the real saving route and back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { finishedStops, rememberStops, sendStops, syncStops, waitingStops, type Account } from "../../lib/yo/montevideoAccount";
import { montevideoStops, NOTEBOOK_COURSE, VOYAGE_COURSE, type MontevideoCourse } from "../../lib/yo/spanish/montevideoStops";
import { addGuestLessons, declineGuest, guestOffer, isPersonalSave, MONTEVIDEO, noteGuest, settleLearningOwner, VISITOR, VOYAGE_SAVE, type Disk } from "../../lib/yo/learningOwner";
import stops from "../../lib/yo/spanish/valeriaPreview/stops.json";

const site = "https://project.supabase.invalid";
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: site, NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-only", SUPABASE_SERVICE_ROLE_KEY: "test-only", NODE_ENV: "test" });
const ANA = "aaaaaaaa-0000-4000-8000-000000000001", BEN = "bbbbbbbb-0000-4000-8000-000000000002";

/** A stand-in database behind the real route: one row per person, course and stop. */
type Row = Record<string, unknown> & { user_id: string; course_id: string; module_id: string };
const rows: Row[] = [];
globalThis.fetch = async (input, init) => {
  const request = new Request(input as RequestInfo, init), at = new URL(request.url);
  assert.equal(at.origin, site, "nothing leaves for anywhere else");
  if (at.pathname === "/auth/v1/user") {
    const id = request.headers.get("authorization")?.replace("Bearer key-of-", "");
    return id === ANA || id === BEN ? Response.json({ id, aud: "authenticated" }) : Response.json({ message: "expired" }, { status: 401 });
  }
  assert.equal(at.pathname, "/rest/v1/yopratiqo_progress_snapshots");
  if (request.method === "POST") {
    assert.equal(at.searchParams.get("on_conflict"), "user_id,course_id,module_id");
    const row = await request.json() as Row, i = rows.findIndex(r => ["user_id", "course_id", "module_id"].every(k => r[k] === row[k]));
    if (i < 0) rows.push(row); else rows[i] = { ...rows[i], ...row };
    return Response.json(row, { status: 201 });
  }
  const is = (k: string) => at.searchParams.get(k)?.replace(/^eq\./, ""), modules = at.searchParams.get("module_id") ?? "";
  return Response.json(rows.filter(r => r.user_id === is("user_id") && r.course_id === is("course_id") && modules.includes(r.module_id)));
};

function disk(start: Record<string, string> = {}): Disk {
  const map = new Map(Object.entries(start));
  return { get length() { return map.size; }, key: i => [...map.keys()][i] ?? null, getItem: k => map.get(k) ?? null, removeItem: k => { map.delete(k); }, setItem: (k, v) => { map.set(k, v); } };
}
/** One device, and who is signed in on it. */
function device(id: string | null) {
  const state = { id, online: true, expired: false, sent: [] as RequestInit[], before: async () => {} }, saves = disk();
  settleLearningOwner(saves, id ?? VISITOR);
  const account: Account = {
    disk: saves, owner: () => state.id ?? VISITOR,
    signIn: async () => state.id ? { owner: state.id, token: state.expired ? "old" : "key-of-" + state.id } : null,
    async request(path, init) {
      assert.equal(path, "/api/yo/progress"); await state.before();
      if (!state.online) throw TypeError("Failed to fetch");
      state.sent.push(init);
      const { GET, POST } = await import("../../app/api/yo/progress/route");
      const request = new Request("https://www.pratiqo.invalid" + path, { method: init.method, headers: init.headers, body: init.body });
      return init.method === "POST" ? POST(request) : GET(request);
    },
  };
  return { state, account, disk: saves, saved: (who = id, course: MontevideoCourse = NOTEBOOK_COURSE) => rows.filter(r => r.user_id === who && r.course_id === course).map(r => r.module_id),
    finish(...ids: string[]) { rememberStops(saves, NOTEBOOK_COURSE, ids); },
    sync: (course: MontevideoCourse = NOTEBOOK_COURSE, open = (ids: string[]) => { if (course === NOTEBOOK_COURSE) rememberStops(saves, course, ids); return true; }) => syncStops(account, course, open) };
}
const [salvo, mercado, vieja, solis, feria] = montevideoStops[NOTEBOOK_COURSE].map(([id]) => id);

test("a stop finished on one device opens as finished on another", async () => {
  rows.length = 0;
  const phone = device(ANA), tablet = device(ANA);
  phone.finish(salvo, mercado); assert.equal(await phone.sync(), true);
  assert.deepEqual(phone.saved(), [salvo, mercado]);
  tablet.finish(vieja); assert.equal(await tablet.sync(), true);
  assert.deepEqual(finishedStops(tablet.disk, NOTEBOOK_COURSE), [salvo, mercado, vieja], "both devices' stops");
  assert.equal(await phone.sync(), true);
  assert.deepEqual(finishedStops(phone.disk, NOTEBOOK_COURSE), [salvo, mercado, vieja]);
  assert.deepEqual(rows.map(r => r.progress_state), ["completed", "completed", "completed"]);
});

test("offline: the stop waits on the device, is sent once, and never twice", async () => {
  rows.length = 0;
  const phone = device(ANA); phone.state.online = false; phone.finish(salvo);
  await assert.rejects(phone.sync());
  assert.deepEqual(waitingStops(phone.disk, ANA, NOTEBOOK_COURSE), [salvo]); assert.equal(rows.length, 0);
  phone.state.online = true; assert.equal(await phone.sync(), true); assert.deepEqual(phone.saved(), [salvo]);
  const posts = () => phone.state.sent.filter(r => r.method === "POST").length;
  assert.equal(posts(), 1); await phone.sync(); await sendStops(phone.account, NOTEBOOK_COURSE); assert.equal(posts(), 1);
  // The answer got lost on the way back: sending again keeps a single copy.
  phone.disk.removeItem("yo.montevideo.saved.v1." + ANA);
  await sendStops(phone.account, NOTEBOOK_COURSE); assert.equal(posts(), 2); assert.equal(rows.length, 1);
});

test("a sign-in too old for the server keeps the stop waiting", async () => {
  rows.length = 0;
  const phone = device(ANA); phone.state.expired = true; phone.finish(salvo);
  assert.equal(await phone.sync(), false); assert.equal(await sendStops(phone.account, NOTEBOOK_COURSE), false);
  assert.equal(rows.length, 0); assert.deepEqual(waitingStops(phone.disk, ANA, NOTEBOOK_COURSE), [salvo]);
  phone.state.expired = false; assert.equal(await phone.sync(), true); assert.deepEqual(phone.saved(), [salvo]);
});

test("one person's stops never reach another account, even when the account changes while sending", async () => {
  rows.length = 0;
  const shared = device(ANA); shared.state.online = false; shared.finish(salvo, mercado, vieja); await assert.rejects(shared.sync());
  shared.state.online = true;
  // Ben signs in elsewhere on this device; the open page has not noticed yet.
  shared.state.id = BEN; assert.equal(await shared.sync(), false); assert.equal(await sendStops(shared.account, NOTEBOOK_COURSE), false); assert.equal(rows.length, 0);
  settleLearningOwner(shared.disk, BEN);
  assert.deepEqual(finishedStops(shared.disk, NOTEBOOK_COURSE), []); assert.equal(await shared.sync(), true); assert.equal(rows.length, 0);
  // Ana is back: hers were kept, and leave under her name only.
  shared.state.id = ANA; settleLearningOwner(shared.disk, ANA);
  let trips = 0; shared.state.before = async () => { if (++trips === 2) shared.state.id = BEN; };
  assert.equal(await sendStops(shared.account, NOTEBOOK_COURSE), false);
  // The one on its way was hers and left with her key; the next one stays on the device.
  assert.deepEqual(rows.map(r => [r.user_id, r.module_id]), [[ANA, salvo], [ANA, mercado]]);
  // What the account has must not open in the lessons of whoever signed in during the wait.
  const tablet = device(ANA); let opened = false; tablet.state.before = async () => { tablet.state.id = BEN; };
  assert.equal(await tablet.sync(NOTEBOOK_COURSE, () => opened = true), false); assert.equal(opened, false);
});

test("without an account nothing is sent", async () => {
  rows.length = 0;
  const visitor = device(null); visitor.finish(salvo);
  assert.equal(await visitor.sync(), false); assert.equal(await sendStops(visitor.account, NOTEBOOK_COURSE), false);
  assert.deepEqual(visitor.state.sent, []);
  // Not even with a key at hand while the open lessons are a visitor's.
  visitor.state.id = ANA; assert.equal(await visitor.sync(), false); assert.deepEqual(visitor.state.sent, []);
});

test("a stamp earned as a guest joins an account whose five days were already done, on every device", async () => {
  const five = (name: string, seals = {}) => JSON.stringify({ week: 1, muted: false, tests: {}, cards: {}, seals,
    log: Object.fromEntries([0, 1, 2, 3, 4].map(j => ["1-" + j, { i: 11, done: true, text: { 0: name }, notes: {}, help: {}, missed: [] }])) });
  const S = "session-0001", now = 1_800_000_000_000, days = montevideoStops[VOYAGE_COURSE].map(([id]) => id).filter(id => id !== "week-1-stamp");
  for (const yes of [true, false]) {
    rows.length = 0;
    const phone = device(ANA), tablet = device(ANA);
    for (const d of [phone, tablet]) { d.disk.setItem(VOYAGE_SAVE, five("Ana")); assert.equal(await d.sync(VOYAGE_COURSE), true); }
    assert.deepEqual(phone.saved(ANA, VOYAGE_COURSE), days); phone.finish(salvo); assert.equal(await phone.sync(), true);

    // The guest visit on the phone: the same five days and the stamp, then two stops of the audio notebook.
    phone.state.id = null; settleLearningOwner(phone.disk, VISITOR); noteGuest(phone.disk, S, now);
    phone.disk.setItem(VOYAGE_SAVE, five("guest", { 1: 1700 })); phone.finish(mercado, vieja);
    assert.equal(await phone.sync(VOYAGE_COURSE), false); assert.equal(rows.length, 6, "a guest sends nothing");

    phone.state.id = ANA; settleLearningOwner(phone.disk, ANA); const offer = guestOffer(phone.disk, ANA, S, now); assert.ok(offer);
    if (yes) assert.ok(addGuestLessons(phone.disk, ANA, offer, S, now)); else declineGuest(phone.disk, ANA, now);
    assert.deepEqual(waitingStops(phone.disk, ANA, VOYAGE_COURSE), yes ? ["week-1-stamp"] : []);
    assert.deepEqual(finishedStops(phone.disk, NOTEBOOK_COURSE), yes ? [salvo, mercado, vieja] : [salvo], "finished stops add up");
    for (const course of [VOYAGE_COURSE, NOTEBOOK_COURSE] as const) assert.equal(await phone.sync(course), true);
    assert.deepEqual(phone.saved(ANA, VOYAGE_COURSE), yes ? [...days, "week-1-stamp"] : days);

    // The second device had the five days: only the stamp is news.
    const news: string[][] = []; assert.equal(await tablet.sync(VOYAGE_COURSE, ids => { news.push(ids); return true; }), true);
    assert.deepEqual(news, yes ? [["week-1-stamp"]] : []);
    assert.equal(await tablet.sync(), true); assert.deepEqual(finishedStops(tablet.disk, NOTEBOOK_COURSE), yes ? [salvo, mercado, vieja] : [salvo]);
    assert.match(phone.disk.getItem(VOYAGE_SAVE)!, /"0":"Ana"/); assert.doesNotMatch(phone.disk.getItem(VOYAGE_SAVE)!, /"0":"guest"/);
  }
});

test("only the name of the finished stop leaves the device", async () => {
  rows.length = 0;
  const phone = device(ANA);
  phone.disk.setItem(VOYAGE_SAVE, JSON.stringify({ week: 1, muted: false, tests: { 1: { i: 2, errors: [0] } }, cards: {}, seals: { 1: 5 },
    log: { "1-0": { i: 11, done: true, text: { 3: "Je m’appelle Ana" }, notes: {}, help: {}, missed: [2] }, "1-1": { i: 4, done: false } } }));
  assert.equal(await phone.sync(VOYAGE_COURSE), true);
  assert.deepEqual(phone.saved(ANA, VOYAGE_COURSE), ["week-1-day-1", "week-1-stamp"], "a started day is not a finished day");
  assert.deepEqual(phone.state.sent.filter(r => r.method === "POST").map(r => JSON.parse(String(r.body))), ["day-1", "stamp"].map((id, i) => ({
    course_id: VOYAGE_COURSE, module_id: "week-1-" + id, module_title: ["Voyage à Montevideo · Une porte, deux repères", "Voyage à Montevideo · Défi culturel"][i], discipline: "Languages", progress_state: "completed" })));
  assert.ok(!JSON.stringify(rows).includes("Ana"));
});

test("stops brought back are kept waiting while a lesson is open", async () => {
  rows.length = 0;
  const phone = device(ANA), tablet = device(ANA); phone.finish(salvo); await phone.sync();
  assert.equal(await tablet.sync(NOTEBOOK_COURSE, () => false), false, "to be tried again");
  assert.deepEqual(finishedStops(tablet.disk, NOTEBOOK_COURSE), []);
  assert.equal(await tablet.sync(), true); assert.deepEqual(finishedStops(tablet.disk, NOTEBOOK_COURSE), [salvo]);
});

test("a place saved before this change counts, and replaying a stop does not unfinish it", () => {
  const at = (stop: number, phase: string) => disk({ [MONTEVIDEO.notebook]: JSON.stringify({ stop, phase }) });
  assert.deepEqual(finishedStops(at(0, "welcome"), NOTEBOOK_COURSE), []);
  assert.deepEqual(finishedStops(at(2, "quiz"), NOTEBOOK_COURSE), [salvo, mercado]);
  assert.deepEqual(finishedStops(at(4, "done"), NOTEBOOK_COURSE), [salvo, mercado, vieja, solis, feria]);
  const d = at(1, "done"); rememberStops(d, NOTEBOOK_COURSE, [mercado]); d.setItem(MONTEVIDEO.notebook, JSON.stringify({ stop: 1, phase: "guide" }));
  assert.deepEqual(finishedStops(d, NOTEBOOK_COURSE), [salvo, mercado]);
  for (const broken of ["{", "[]", "null", '{"stop":"x"}']) for (const key of [MONTEVIDEO.notebook, MONTEVIDEO.finished, VOYAGE_SAVE])
    for (const course of [NOTEBOOK_COURSE, VOYAGE_COURSE] as const) assert.deepEqual(finishedStops(disk({ [key]: broken }), course), []);
  assert.ok(isPersonalSave(MONTEVIDEO.finished)); assert.ok(!isPersonalSave("yo.montevideo.saved.v1." + ANA));
});

test("the saved names match the lessons, and never change", () => {
  assert.deepEqual(montevideoStops[NOTEBOOK_COURSE].map(([id]) => id), ["palacio-salvo", "mercado-del-puerto", "ciudad-vieja", "teatro-solis", "feria-y-rambla"]);
  assert.deepEqual(montevideoStops[VOYAGE_COURSE].map(([id]) => id), ["week-1-day-1", "week-1-day-2", "week-1-day-3", "week-1-day-4", "week-1-day-5", "week-1-stamp"]);
  assert.deepEqual(montevideoStops[NOTEBOOK_COURSE].map(([, title]) => title.fr.replace("Montevideo · ", "")), stops.map(stop => stop.name));
  const { weeks } = JSON.parse(readFileSync("public/voyages/montevideo/week.js", "utf8").trim().slice("window.weekData=".length, -1)) as { weeks: { days: { name: string }[] }[] };
  assert.deepEqual(montevideoStops[VOYAGE_COURSE].slice(0, 5).map(([, title]) => title.fr.split(" · ")[1]), weeks[0].days.map(day => day.name));
});
