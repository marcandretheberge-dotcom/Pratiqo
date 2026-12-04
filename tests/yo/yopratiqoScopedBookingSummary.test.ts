import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TeacherLearningInsightCard } from "@/components/yo/TeacherLearningInsightCard";
import type { BookingBridgeSummaryJson } from "@/lib/yopratiqo/teacherBridgeBookingPersistence";
import { PGlite } from "@electric-sql/pglite";
import { GET, POST } from "@/app/api/bookings/[id]/yopratiqo-bridge/route";
import { GET as previewProgress, POST as saveProgress } from "@/app/api/yo/progress/route";
import { authoredProgressTitle, catalogProgressFilter, progressCatalog } from "@/lib/yopratiqo/progressCatalog";
import { YO_LANGUAGE_IDS } from "@/lib/yo/config/languages";
import { dominicanRdModuleProgressPayload } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { japaneseCourseUnits } from "@/lib/yo/japaneseCourse";
import { bookingBridgeLanguage } from "@/lib/yopratiqo/bookingBridgeLanguage";
import { parseProgressSnapshotPayload } from "@/lib/yopratiqo/progressSnapshotPersistence";

const learner = "00000000-0000-4000-8000-000000000001";
const teacher = "00000000-0000-4000-8000-000000000002";
const otherTeacher = "00000000-0000-4000-8000-000000000003";
const spanish = "00000000-0000-4000-8000-000000000010";
const japanese = "00000000-0000-4000-8000-000000000011";
const historic = "00000000-0000-4000-8000-000000000012";
const base = "http://fixture.local";
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const request = (body?: object, url = base) => new Request(url, {
  method: body ? "POST" : "GET", headers: { Authorization: "Bearer fixture-session", "Content-Type": "application/json" },
  body: body ? JSON.stringify(body) : undefined,
});
const json = (value: unknown, status = 200) => Response.json(value, { status });
type RecordRow = Record<string, string | boolean | object | null>;

async function checkRoutes() {
  const trial = dominicanRdModuleProgressPayload("module-2", "fr");
  const jp = japaneseCourseUnits[0];
  const first = { ...trial, user_id: learner, skill_tags: ["listening"], score_band: "developing", difficulty_tags: ["needs_listening_repetition"], last_activity_at: "2026-11-01T01:00:00Z" };
  const snapshots = [
    first,
    { ...first, course_id: "japanese-foundations", module_id: jp.id, module_title: jp.title.fr },
    { ...first, module_id: "module-3", progress_state: "started" },
    { ...first, module_id: "module-4", user_id: otherTeacher },
    { ...first, module_id: "unknown", module_title: "Unknown module" },
  ];
  const bookings = [spanish, japanese].map((id, index) => ({
    id, student_id: learner, teacher_id: "teacher", status: "confirmed", slot_date: "2099-08-14", time_slot: "11h00",
    teacher_offer_id: "offer", teacher_offer_discipline_id_snapshot: index ? "japonais" : "espagnol",
    teachers: { discipline: "Langues", timezone: "America/Toronto", teacher_disciplines: [] }, learner_profiles: null,
  }));
  const records = new Map<string, RecordRow>();
  let tick = 0;
  const originalFetch = globalThis.fetch;
  const previousEnv = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service: process.env.SUPABASE_SERVICE_ROLE_KEY };
  const previousNodeEnv = process.env.NODE_ENV;
  // Route rate limits fail open under NODE_ENV=test; their own coverage is tests/security/yopratiqoRouteRateLimits.test.ts.
  Object.defineProperty(process.env, "NODE_ENV", { value: "test", configurable: true, enumerable: true, writable: true });
  process.env.NEXT_PUBLIC_SUPABASE_URL = base;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service";
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    assert.equal(url.origin, base);
    const eq = (name: string) => url.searchParams.get(name)?.replace(/^eq\./, "");
    if (url.pathname === "/auth/v1/user") return json({ id: learner, aud: "authenticated", role: "authenticated" });
    if (url.pathname.endsWith("/bookings")) return json(bookings.find(b => b.id === eq("id")) ?? null);
    if (url.pathname.endsWith("/yopratiqo_progress_snapshots")) {
      if (req.method === "POST") {
        const saved = await req.json();
        assert.equal(saved.user_id, learner);
        assert.equal(saved.module_title, trial.module_title);
        return json(saved);
      }
      assert.equal(eq("user_id"), learner);
      const modules = url.searchParams.get("module_id") ?? "";
      return json(snapshots.filter(row => row.user_id === eq("user_id") && row.course_id === eq("course_id")
        && row.progress_state === eq("progress_state") && modules.slice(4, -1).split(",").includes(row.module_id)));
    }
    assert.ok(url.pathname.endsWith("/booking_yopratiqo_learning_summaries"));
    if (req.method === "GET") return json(records.get(eq("booking_id") ?? "") ?? null);
    const row = await req.json() as RecordRow;
    const key = String(row.booking_id);
    const prev = records.get(key);
    if (req.method === "PATCH" && prev?.updated_at !== eq("updated_at")) return json([]);
    if (req.method === "POST" && prev && !req.headers.get("Prefer")?.includes("resolution=merge-duplicates")) {
      return json({ code: "23505", message: "Duplicate booking" }, 409);
    }
    records.set(key, { ...row, updated_at: String(++tick) });
    return json([{ booking_id: key }]);
  };
  try {
    const path = base + "/api/yo/progress";
    const valid = { ...trial, user_id: teacher, module_title: "Unknown title" };
    assert.equal((await saveProgress(request(valid, path))).status, 200);
    assert.equal((await saveProgress(request({ ...valid, module_id: jp.id }, path))).status, 400);
    assert.equal((await saveProgress(request({ ...valid, course_id: "unknown" }, path))).status, 400);
    const oldPayload = parseProgressSnapshotPayload(first);
    assert.ok(oldPayload.ok);
    assert.deepEqual([oldPayload.value.scoreBand, oldPayload.value.skillTags, oldPayload.value.difficultyTags], [null, [], ["not_enough_signal"]]);
    const es = await (await previewProgress(request(undefined, base + "/?bridgeLanguage=es"))).json();
    assert.deepEqual(es.modules, [trial.module_title]);
    const jpPreview = await (await GET(request(), ctx(japanese))).json();
    assert.deepEqual(jpPreview.modules, [jp.title.fr]);
    const grant = { consent_granted: true, language: "es", revision: es.revision };
    assert.equal((await POST(request(grant), ctx(japanese))).status, 409);
    assert.equal((await POST(request(grant), ctx(spanish))).status, 200);
    const summary = records.get(spanish)?.summary as BookingBridgeSummaryJson;
    assert.deepEqual(summary.completedModules, [trial.module_title]);
    assert.deepEqual([summary.strengths, summary.difficultyTags, summary.currentLevel, summary.suggestedTeacherFocus], [[], ["not_enough_signal"], null, []]);
    const rendered = renderToStaticMarkup(createElement(TeacherLearningInsightCard, {
      locale: "fr", insight: {
        id: spanish, generatedAt: first.last_activity_at, sharedByStudentConsent: true,
        progressSummary: { ...summary, consentState: { status: "granted", scope: "summary_only", bookingId: spanish } },
      },
    }));
    assert.ok(rendered.includes(trial.module_title));
    assert.match(rendered, /restent à évaluer/);
    assert.doesNotMatch(rendered, /Forces|À pratiquer|developing|not enough signal|A1/);
    const oldGrant = { ...records.get(spanish)!, booking_id: japanese, shared_language: null, summary_version: "v1" };
    records.set(japanese, oldGrant);
    const recheck = await (await GET(request(), ctx(japanese))).json();
    assert.equal(recheck.shared, false);
    assert.deepEqual(recheck.modules, [jp.title.fr]);
    assert.equal((await POST(request({ consent_granted: true, language: "ja", revision: recheck.revision, consentRevision: recheck.consentRevision }), ctx(japanese))).status, 200);
    assert.deepEqual((records.get(japanese)?.summary as BookingBridgeSummaryJson).completedModules, [jp.title.fr]);
    snapshots.push({ ...first, module_id: "module-3", module_title: "Old free-form title" });
    const shared = await (await GET(request(), ctx(spanish))).json();
    assert.equal(shared.shared, true);
    assert.deepEqual(shared.modules, es.modules);
    assert.equal((await POST(request({ consent_granted: false }), ctx(spanish))).status, 200);
    assert.equal(records.get(spanish)?.summary, null);
    const newPreview = await (await GET(request(), ctx(spanish))).json();
    assert.deepEqual(newPreview.modules.sort(), [trial.module_title, dominicanRdModuleProgressPayload("module-3", "fr").module_title].sort());
    assert.equal((await POST(request({ ...grant, consentRevision: shared.consentRevision, revision: newPreview.revision }), ctx(spanish))).status, 409);
    assert.equal((await POST(request({ ...grant, consentRevision: newPreview.consentRevision }), ctx(spanish))).status, 409);
    bookings[0].status = "cancelled";
    assert.equal((await POST(request({ ...grant, consentRevision: newPreview.consentRevision, revision: newPreview.revision }), ctx(spanish))).status, 409);
    assert.equal((await POST(request({ consent_granted: false }), ctx(spanish))).status, 200);
    assert.equal(bookingBridgeLanguage(null, null, "Langues", [{ discipline: "espagnol" }, { discipline: "japonais" }]), null);
    assert.equal(bookingBridgeLanguage(null, null, "Japonais"), "ja");
  } finally {
    globalThis.fetch = originalFetch;
    if (previousNodeEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Object.defineProperty(process.env, "NODE_ENV", { value: previousNodeEnv, configurable: true, enumerable: true, writable: true });
    for (const [name, value] of Object.entries({ NEXT_PUBLIC_SUPABASE_URL: previousEnv.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: previousEnv.anon, SUPABASE_SERVICE_ROLE_KEY: previousEnv.service })) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  }
}

async function checkDatabase() {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA auth; CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.sub',true)::uuid $$;
      CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE TABLE public.teachers(id text PRIMARY KEY, user_id uuid);
      CREATE TABLE public.bookings(id uuid PRIMARY KEY, student_id uuid, teacher_id text, status text);
      GRANT USAGE ON SCHEMA auth TO authenticated; GRANT SELECT ON public.teachers, public.bookings TO authenticated;
    `);
    for (const file of ["077_booking_yopratiqo_learning_summaries.sql", "078_yopratiqo_progress_snapshots.sql", "20261130120000_yopratiqo_server_only_writes.sql", "20261201044408_yopratiqo_booking_scoped_summaries.sql", "20261204044634_yopratiqo_preserve_module_completion.sql"]) {
      await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    }
    await db.query("INSERT INTO auth.users VALUES ($1),($2),($3)", [learner, teacher, otherTeacher]);
    const save = async (state: string, at: string) => {
      const { rows } = await db.query<{ progress_state: string; completed: string | null; last: string }>(`
        INSERT INTO yopratiqo_progress_snapshots
          (user_id, course_id, module_id, module_title, discipline, progress_state, completed_at, last_activity_at)
        VALUES ($1,'yopratiqo:es:dr','module-2','Hotel','Languages',$2,
          CASE WHEN $2 = 'completed' THEN $3::timestamptz END,$3::timestamptz)
        ON CONFLICT (user_id,course_id,module_id) DO UPDATE SET progress_state=excluded.progress_state,
          completed_at=excluded.completed_at, last_activity_at=excluded.last_activity_at
        RETURNING progress_state, to_char(completed_at,'YYYY-MM-DD') AS completed,
          to_char(last_activity_at,'YYYY-MM-DD') AS last`, [learner, state, at]);
      return rows[0];
    };
    assert.equal((await save("started", "2026-01-01")).completed, null);
    assert.equal((await save("reviewed", "2026-01-02")).progress_state, "reviewed");
    assert.equal((await save("started", "2026-01-01")).progress_state, "reviewed");
    await save("completed", "2026-01-03");
    await save("completed", "2026-01-04");
    await save("reviewed", "2026-01-05");
    assert.deepEqual(await save("started", "2026-01-02"), {
      progress_state: "completed", completed: "2026-01-03", last: "2026-01-05",
    });
    await db.query("INSERT INTO teachers VALUES ('booked',$1),('other',$2)", [teacher, otherTeacher]);
    for (const id of [spanish, historic]) {
      await db.query("INSERT INTO bookings VALUES ($1,$2,'booked','confirmed')", [id, learner]);
      await db.query("INSERT INTO booking_yopratiqo_learning_summaries(booking_id,student_id,teacher_id,consent_granted,consent_granted_at,shared_language,summary_version,summary) VALUES ($1,$2,'booked',true,now(),$3,$4,$5)", [id, learner, id === historic ? null : "es", id === historic ? "v1" : "v2", JSON.stringify({ discipline: "es" })]);
    }
    const visible = async (user: string) => {
      await db.exec("SET ROLE authenticated");
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [user]);
      const { rows } = await db.query<{ booking_id: string }>("SELECT booking_id FROM booking_yopratiqo_learning_summaries ORDER BY booking_id");
      await db.exec("RESET ROLE");
      return rows.map(r => r.booking_id);
    };
    assert.deepEqual(await visible(teacher), [spanish]);
    assert.deepEqual(await visible(learner), [spanish, historic]);
    assert.deepEqual(await visible(otherTeacher), []);
    await db.query("UPDATE bookings SET status='cancelled' WHERE id=$1", [spanish]);
    assert.deepEqual(await visible(teacher), []);
    await db.query("UPDATE bookings SET status='confirmed' WHERE id=$1", [spanish]);
    await db.query("UPDATE booking_yopratiqo_learning_summaries SET consent_granted=false WHERE booking_id=$1", [spanish]);
    assert.deepEqual(await visible(teacher), []);
  } finally { await db.close(); }
}

async function main() {
  const filter = await catalogProgressFilter();
  let pairs = 0;
  for (const language of YO_LANGUAGE_IDS) {
    for (const [course, modules] of await progressCatalog(language)) {
      assert.ok(modules.size > 0);
      pairs += modules.size;
      const quoted = [...modules.keys()].map(id => JSON.stringify(id)).join(",");
      assert.ok(filter.includes(`and(course_id.eq.${JSON.stringify(course)},module_id.in.(${quoted}))`));
      const [id, title] = [...modules][0];
      assert.equal(await authoredProgressTitle(course, id, title.en), title.en);
    }
  }
  assert.ok(pairs > 64 && pairs < 1000, "all valid pairs fit within the PostgREST row cap");
  assert.ok(await authoredProgressTitle("ja-foundations", "jp-foundation-final", ""));
  assert.ok(await authoredProgressTitle("yopratiqo:es:dr", "module-2", ""));
  const dashboard = await readFile("components/StudentDashboard.tsx", "utf8");
  assert.match(dashboard, /<BookingSummarySharing\b[^>]*bookingId=\{nextLesson\.bookingId\}/, "The next appointment must offer consent controls");
  assert.match(dashboard, /<BookingSummarySharing\b[^>]*bookingId=\{b\.bookingId\}/, "Each later appointment must offer its own consent controls");
  await checkRoutes();
  await checkDatabase();
  console.log("Booking summary passed for two languages, completion evidence, existing consent, withdrawal and PostgreSQL row visibility.");
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
