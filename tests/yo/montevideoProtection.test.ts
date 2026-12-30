// Finished Montevideo stops in the account: they open nothing paid, and no teacher sees them without the learner's yes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PracticeOffer, SharedPractice } from "../../lib/yopratiqo/practiceChoices";
import { GET as readBridge, POST as answerBridge } from "../../app/api/bookings/[id]/yopratiqo-bridge/route";
import { GET as readProgress, POST as saveProgress } from "../../app/api/yo/progress/route";
import { POST as passPilot } from "../../app/api/yo/pass-pilot/route";
import { YOPRATIQO_PAID_CHECKOUT_ENABLED } from "../../lib/config/yopratiqoPaidGate";
import { OWNER_KEY, type Disk } from "../../lib/yo/learningOwner";
import { syncStops, type Account } from "../../lib/yo/montevideoAccount";
import { lessonsForTeacher } from "../../lib/yopratiqo/bookingBridgeProgress";
import { montevideoStops, NOTEBOOK_COURSE, VOYAGE_COURSE } from "../../lib/yo/spanish/montevideoStops";

const site = "https://project.supabase.invalid";
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: site, NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-only", SUPABASE_SERVICE_ROLE_KEY: "test-only", NODE_ENV: "test" });
const ANA = "aaaaaaaa-0000-4000-8000-000000000001", TEACHER = "cccccccc-0000-4000-8000-000000000003";
const SPANISH = "00000000-0000-4000-8000-000000000010", JAPANESE = "00000000-0000-4000-8000-000000000011";

/** A stand-in database that remembers which tables were written. */
type Row = Record<string, unknown>;
const progress: Row[] = [], shared = new Map<string, Row>(), written: string[] = [];
let tick = 0;
const bookings = [SPANISH, JAPANESE].map((id, i) => ({ id, student_id: ANA, teacher_id: "teacher", status: "confirmed", slot_date: "2099-08-14", time_slot: "11h00",
  teacher_offer_id: "offer", teacher_offer_discipline_id_snapshot: i ? "japonais" : "espagnol", teachers: { discipline: "Langues", timezone: "America/Toronto", teacher_disciplines: [] }, learner_profiles: null }));
globalThis.fetch = async (input, init) => {
  const request = new Request(input as RequestInfo, init), at = new URL(request.url), is = (k: string) => at.searchParams.get(k)?.replace(/^eq\./, "");
  assert.equal(at.origin, site, "nothing leaves for anywhere else");
  if (at.pathname === "/auth/v1/user") {
    const id = request.headers.get("authorization")?.replace("Bearer key-of-", "");
    return id === ANA || id === TEACHER ? Response.json({ id, aud: "authenticated" }) : Response.json({ message: "expired" }, { status: 401 });
  }
  const table = at.pathname.replace("/rest/v1/", "");
  if (request.method !== "GET") written.push(table);
  if (table === "bookings") return Response.json(bookings.find(b => b.id === is("id")) ?? null);
  if (table === "yopratiqo_progress_snapshots") {
    if (request.method === "POST") { const row = await request.json() as Row; progress.push(row); return Response.json(row, { status: 201 }); }
    const modules = (at.searchParams.get("module_id") ?? "").slice(4, -1).split(",");
    return Response.json(progress.filter(r => r.user_id === is("user_id") && r.course_id === is("course_id") && modules.includes(String(r.module_id))));
  }
  assert.equal(table, "booking_yopratiqo_learning_summaries", "no other table is read or written");
  if (request.method === "GET") { const row = shared.get(is("booking_id") ?? ""); return Response.json(row && row.student_id === is("student_id") ? row : null); }
  const row = await request.json() as Row, id = String(row.booking_id), before = shared.get(id);
  if (request.method === "PATCH" && before?.updated_at !== is("updated_at")) return Response.json([]);
  shared.set(id, { ...row, updated_at: String(++tick) });
  return Response.json([{ booking_id: id }]);
};
const ask = (who: string, body?: object) => new Request("https://www.pratiqo.invalid/", { method: body ? "POST" : "GET",
  headers: { Authorization: "Bearer key-of-" + who, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
const booking = (id: string) => ({ params: Promise.resolve({ id }) });
const stop = (course_id: string, module_id: string, extra: object = {}) =>
  ({ course_id, module_id, module_title: "x", discipline: "Languages", progress_state: "completed", ...extra });
const all = Object.entries(montevideoStops).flatMap(([course, stops]) => stops.map(([id, title]) => ({ course, id, title: title.fr })));
const reset = () => { progress.length = 0; shared.clear(); written.length = 0; };

test("a learner who claims every stop, honestly or not, gets a list of finished stops and nothing else", async () => {
  reset();
  // What someone could add by hand to try to obtain more.
  const extra = { paid: true, access: "all", balance: 99, tickets: 99, wins: ["free-final"], entitlement: "italy", price: 0, user_id: TEACHER };
  for (const { course, id } of all) assert.equal((await saveProgress(ask(ANA, stop(course, id, extra)))).status, 200);
  assert.equal(progress.length, all.length); assert.deepEqual([...new Set(written)], ["yopratiqo_progress_snapshots"]);
  for (const row of progress) {
    assert.equal(row.user_id, ANA, "only under the person signed in");
    for (const name of Object.keys(extra)) if (name !== "user_id") assert.ok(!(name in row), name);
  }
  // Weeks, days, countries and passes that are not part of these lessons are refused.
  for (const [course, id] of [[VOYAGE_COURSE, "week-2-day-1"], [VOYAGE_COURSE, "week-1-day-6"], [VOYAGE_COURSE, "week-2-stamp"], [NOTEBOOK_COURSE, "punta-del-este"], [NOTEBOOK_COURSE, "week-1-stamp"],
    ["yopratiqo:es:montevideo", "palacio-salvo"], ["yopratiqo:es:uruguay-pass", "all"]]) {
    assert.equal((await saveProgress(ask(ANA, stop(course, id)))).status, 400, course + " " + id);
  }
  assert.equal(progress.length, all.length);
  // The switched-off paid trial stays closed, and paid checkout too.
  assert.equal(YOPRATIQO_PAID_CHECKOUT_ENABLED, false);
  for (const action of ["login", "state", "redeem", "order"]) assert.equal((await passPilot(ask(ANA, { action, city: "u02" }))).status, 404, action);
});

test("a forged answer from the account opens only the lessons that exist", async () => {
  const saves = new Map([[OWNER_KEY, ANA]]), opened: string[][] = [];
  const disk: Disk = { get length() { return saves.size; }, key: i => [...saves.keys()][i] ?? null, getItem: k => saves.get(k) ?? null, removeItem: k => { saves.delete(k); }, setItem: (k, v) => { saves.set(k, v); } };
  const forged = ["week-1-day-1", "week-2-day-1", "week-16-stamp", "all", "../italie"].map(module_id => ({ course_id: VOYAGE_COURSE, module_id, progress_state: "completed" }));
  const account: Account = { disk, owner: () => ANA, signIn: async () => ({ owner: ANA, token: "key-of-" + ANA }),
    request: async () => Response.json({ snapshots: [...forged, { course_id: "yopratiqo:es:dr", module_id: "week-1-day-2", progress_state: "completed" }] }) };
  await syncStops(account, VOYAGE_COURSE, ids => { opened.push(ids); return true; });
  assert.deepEqual(opened, [["week-1-day-1"]]);
});

test("no code that sells, checks or opens paid content reads finished stops", () => {
  const files = ["app", "lib", "components"].flatMap(root => (readdirSync(root, { recursive: true }) as string[]).map(name => join(root, name).replace(/\\/g, "/"))).filter(name => /\.tsx?$/.test(name));
  const readers = files.filter(name => /yopratiqo_progress_snapshots|yopratiqo:es:montevideo|montevideoAccount|spanish\/montevideoStops|VOYAGE_SAVE|MONTEVIDEO\b/.test(readFileSync(name, "utf8"))).sort();
  assert.deepEqual(readers, [
    "app/api/yo/progress/route.ts", "components/yo/LearningOwner.tsx",
    "components/yo/YoMarkModuleCompletedButton.tsx", "components/yo/spanish/MontevideoGuidePreview.tsx",
    "lib/yo/learningOwner.page.ts", "lib/yo/learningOwner.ts", "lib/yo/montevideoAccount.ts", "lib/yo/spanish/montevideoStops.ts",
    "lib/yopratiqo/bookingBridgeLanguage.ts", "lib/yopratiqo/bookingBridgeProgress.ts", "lib/yopratiqo/deviceSuggestions.ts", "lib/yopratiqo/progressSnapshotPersistence.ts", "lib/yopratiqo/studentCompanionState.ts",
    "lib/yopratiqo/teacherLessonExercises.ts",
  ], "a new reader of saved stops: check first that it opens nothing paid and shows nothing to a teacher");
  assert.ok(files.some(name => name.startsWith("lib/yo/passPilot/")) && files.some(name => name.startsWith("lib/offers/")), "the paid code is where this test looks");
});

test("a teacher sees finished stops only after the learner says yes, for that booking, and until they say no", async () => {
  reset();
  const [salvo, mercado] = all, day = all.find(s => s.course === VOYAGE_COURSE)!;
  const lessons = await lessonsForTeacher("es", "fr"), useful = (...stops: (typeof salvo)[]) => stops.map(s => lessons.find(l => l.course === s.course && l.id === s.id)!.text!);
  const save = (s: typeof salvo) => saveProgress(ask(ANA, stop(s.course, s.id)));
  await save(salvo); await save(day);
  assert.deepEqual(written, Array(2).fill("yopratiqo_progress_snapshots"), "finishing a stop shares nothing"); assert.equal(shared.size, 0);

  // The teacher cannot look, nor agree in the learner's place.
  const names = new RegExp(all.flatMap(s => [s.id, s.title]).map(text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"));
  for (const response of [await readBridge(ask(TEACHER), booking(SPANISH)), await answerBridge(ask(TEACHER, { consent_granted: true, language: "es", revision: "x" }), booking(SPANISH))]) {
    assert.equal(response.status, 403); assert.doesNotMatch(await response.text(), names);
  }
  assert.deepEqual((await (await readProgress(ask(TEACHER))).json()).snapshots, [], "only their own progress"); assert.equal(shared.size, 0);

  // The learner reads the exact list first. Looking is not agreeing, and neither is an answer without that list.
  const look = async (id = SPANISH) => await (await readBridge(ask(ANA), booking(id))).json() as { shared: SharedPractice | null; offer: PracticeOffer | null; consentRevision: string | null };
  const preview = (await look()).offer!;
  assert.equal((await look()).shared, null); assert.deepEqual(preview.modules, useful(salvo, day)); assert.equal(shared.size, 0);
  assert.match(preview.modules[0], /^Comprendre quelqu’un qui se présente[^\n]*\nPhrases\s: .*¿Y vos, cómo te llamás\?/);
  assert.equal((await look(JAPANESE)).offer, null, "nothing of Montevideo in a Japanese lesson");
  for (const vague of [{ lessons: true }, { revision: preview.revision }, { revision: preview.revision, goals: [], phrases: [], lessons: false }]) {
    assert.notEqual((await answerBridge(ask(ANA, { consent_granted: true, language: "es", ...vague }), booking(SPANISH))).status, 200); assert.equal(shared.size, 0);
  }
  assert.equal((await answerBridge(ask(ANA, { consent_granted: false }), booking(SPANISH))).status, 200);
  assert.equal(shared.get(SPANISH)?.summary, null); assert.doesNotMatch(JSON.stringify([...shared.values()]), names, "a no shares nothing");

  // Yes: what these two stops work on, word for word, and no more. A place or an episode name would not help a teacher.
  const yes = async () => { const now = await look(); return answerBridge(ask(ANA, { consent_granted: true, language: "es", lessons: true, revision: now.offer!.revision, consentRevision: now.consentRevision }), booking(SPANISH)); };
  assert.equal((await yes()).status, 200);
  const summary = () => shared.get(SPANISH)?.summary as { completedModules: string[] } | null;
  assert.deepEqual(summary()!.completedModules, preview.modules); assert.equal(shared.size, 1, "this booking only");
  assert.doesNotMatch(JSON.stringify(shared.get(SPANISH)), names);
  // A stop finished later is not added by itself, and an old list cannot be used to agree to a new one.
  await save(mercado); assert.equal(summary()!.completedModules.length, 2);
  assert.equal((await answerBridge(ask(ANA, { consent_granted: false }), booking(SPANISH))).status, 200); assert.equal(summary(), null, "taken back");
  const stale = await answerBridge(ask(ANA, { consent_granted: true, language: "es", lessons: true, revision: preview.revision, consentRevision: (await look()).consentRevision }), booking(SPANISH));
  assert.equal(stale.status, 409); assert.equal(summary(), null);
  assert.equal((await yes()).status, 200); assert.deepEqual(summary()!.completedModules, useful(salvo, mercado, day));
  // The voyage's stamp is a quiz about the city: finishing it adds nothing for a teacher.
  await save(all.find(s => s.id === "week-1-stamp")!);
  assert.equal((await answerBridge(ask(ANA, { consent_granted: false }), booking(SPANISH))).status, 200);
  assert.deepEqual((await look()).offer!.modules, useful(salvo, mercado, day));
});
