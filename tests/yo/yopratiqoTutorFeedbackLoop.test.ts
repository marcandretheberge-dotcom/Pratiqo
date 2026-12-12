/**
 * Roadmap item 12 · Close the tutor feedback loop.
 *
 * Exercises the real route handlers and refresh job against an in-memory
 * PostgREST stand-in, then the shipped migrations in PGlite:
 *   • the 24-hour refresh only rewrites a consented, eligible booking;
 *   • a cancelled booking gets no refresh and no tutor tag;
 *   • withdrawn consent blocks both the refresh and the teacher read;
 *   • a different teacher (or the learner) cannot tag;
 *   • one completed lesson hands an objective to the learner's next review.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { GET as bridgeGet } from "@/app/api/bookings/[id]/yopratiqo-bridge/route";
import { GET as objectivesGet, POST as objectivesPost } from "@/app/api/bookings/[id]/yopratiqo-objectives/route";
import { GET as tutorReviewsGet } from "@/app/api/yo/tutor-reviews/route";
import { GET as refreshCron } from "@/app/api/cron/yopratiqo/bridge-refresh/route";
import { dominicanRdModuleProgressPayload } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { japaneseCourseUnits } from "@/lib/yo/japaneseCourse";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { refreshUpcomingBookingSummaries } from "@/lib/yopratiqo/bookingBridgeRefresh";
import { BOOKING_BRIDGE_SUMMARY_VERSION, type BookingBridgeSummaryJson } from "@/lib/yopratiqo/teacherBridgeBookingPersistence";
import { nextReviewDueAt, parseTutorTagPayload, tutorTagEligibility } from "@/lib/yopratiqo/tutorReviewHandoff";

const learner = "00000000-0000-4000-8000-000000000001";
const teacherUser = "00000000-0000-4000-8000-000000000002";
const otherTeacherUser = "00000000-0000-4000-8000-000000000003";
const otherLearner = "00000000-0000-4000-8000-000000000004";
const ids = {
  upcoming: "00000000-0000-4000-8000-000000000101",
  cancelledUpcoming: "00000000-0000-4000-8000-000000000102",
  withdrawnUpcoming: "00000000-0000-4000-8000-000000000103",
  later: "00000000-0000-4000-8000-000000000104",
  racing: "00000000-0000-4000-8000-000000000105",
  completed: "00000000-0000-4000-8000-000000000201",
  cancelledPast: "00000000-0000-4000-8000-000000000202",
  confirmedPast: "00000000-0000-4000-8000-000000000203",
};
const base = "http://fixture.local";
const HOUR = 3_600_000;
type Row = Record<string, unknown>;

const tokens: Record<string, string> = { learner, teacher: teacherUser, other: otherTeacherUser, otherLearner };
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const call = (who: string, url = base, body?: object) => new Request(url, {
  method: body ? "POST" : "GET",
  headers: { Authorization: `Bearer ${who}`, "Content-Type": "application/json" },
  body: body ? JSON.stringify(body) : undefined,
});

/** UTC wall time for a booking row whose teacher books in UTC. */
function slotAt(date: Date) {
  const iso = date.toISOString();
  return { slot_date: iso.slice(0, 10), time_slot: iso.slice(11, 16) };
}

function booking(id: string, status: string, at: Date, teacher = "booked"): Row {
  return {
    id, student_id: learner, teacher_id: teacher, status, ...slotAt(at), date: null, time: null, duration_minutes: 60,
    teacher_offer_id: "offer", teacher_offer_discipline_id_snapshot: "espagnol", teacher_offer_specialite_snapshot: null,
    learner_profile_id: null, learner_profiles: null,
    teachers: { user_id: teacher === "booked" ? teacherUser : otherTeacherUser, discipline: "Langues", timezone: "UTC", teacher_disciplines: [] },
  };
}

/** Minimal PostgREST: eq / in / is filters, order, upsert conflict handling and conditional PATCH. */
class FakeRest {
  tables: Record<string, Row[]> = {};
  tick = 0;
  beforePatch: ((table: string, filters: URLSearchParams) => void) | null = null;
  uniques: Record<string, string[]> = {
    booking_yopratiqo_learning_summaries: ["booking_id"],
    yopratiqo_tutor_review_handoffs: ["booking_id", "course_id", "module_id"],
  };

  rows(table: string) { return (this.tables[table] ??= []); }

  static values(raw: string) {
    return [...raw.matchAll(/"([^"]*)"|([^,]+)/g)].map(m => m[1] ?? m[2]);
  }

  matches(row: Row, params: URLSearchParams) {
    for (const [key, raw] of params) {
      if (["select", "order", "limit", "on_conflict", "columns", "or"].includes(key)) continue;
      const value = row[key];
      if (raw.startsWith("eq.")) { if (String(value) !== raw.slice(3)) return false; }
      else if (raw.startsWith("in.(")) { if (!FakeRest.values(raw.slice(4, -1)).includes(String(value))) return false; }
      else if (raw === "is.null") { if (value != null) return false; }
      else throw new Error(`Unsupported filter ${key}=${raw}`);
    }
    return true;
  }

  async handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const table = url.pathname.split("/").pop()!;
    const rows = this.rows(table);
    const params = url.searchParams;
    if (req.method === "GET") {
      let out = rows.filter(row => this.matches(row, params));
      const order = params.get("order");
      if (order) {
        const [column, direction] = order.split(",")[0].split(".");
        out = [...out].sort((a, b) => String(a[column]).localeCompare(String(b[column])) * (direction === "desc" ? -1 : 1));
      }
      return Response.json(out.map(row => ({ ...row })));
    }
    if (req.method === "PATCH") {
      this.beforePatch?.(table, params);
      const patch = await req.json() as Row;
      const hit = rows.filter(row => this.matches(row, params));
      for (const row of hit) Object.assign(row, patch, { updated_at: `2026-12-01T00:00:${String(++this.tick).padStart(2, "0")}Z` });
      return Response.json(hit.map(row => ({ ...row })));
    }
    if (req.method === "POST") {
      const body = await req.json() as Row | Row[];
      const prefer = req.headers.get("Prefer") ?? "";
      const key = this.uniques[table] ?? [];
      const saved: Row[] = [];
      for (const input of Array.isArray(body) ? body : [body]) {
        const existing = rows.find(row => key.length > 0 && key.every(column => row[column] === input[column]));
        if (existing && prefer.includes("ignore-duplicates")) continue;
        if (existing && !prefer.includes("merge-duplicates")) return Response.json({ code: "23505", message: "duplicate" }, { status: 409 });
        const row = { id: `row-${++this.tick}`, created_at: new Date(Date.now() + this.tick).toISOString(), ...input, updated_at: `2026-12-01T00:00:${String(++this.tick).padStart(2, "0")}Z` };
        if (existing) Object.assign(existing, row); else rows.push(row);
        saved.push(row);
      }
      return Response.json(saved);
    }
    throw new Error(`Unsupported ${req.method} ${table}`);
  }
}

async function withFakeSupabase(fake: FakeRest, run: () => Promise<void>) {
  const originalFetch = globalThis.fetch;
  const previous = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  };
  const previousNodeEnv = process.env.NODE_ENV;
  // Route rate limits fail open under NODE_ENV=test; tests/security/yopratiqoRouteRateLimits.test.ts covers them.
  Object.defineProperty(process.env, "NODE_ENV", { value: "test", configurable: true, enumerable: true, writable: true });
  process.env.NEXT_PUBLIC_SUPABASE_URL = base;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service";
  process.env.CRON_SECRET = "fixture-cron-secret";
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    assert.equal(url.origin, base);
    if (url.pathname === "/auth/v1/user") {
      const who = tokens[(req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")];
      return who ? Response.json({ id: who, aud: "authenticated", role: "authenticated" }) : Response.json({ message: "bad jwt" }, { status: 401 });
    }
    return fake.handle(req);
  };
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
    if (previousNodeEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Object.defineProperty(process.env, "NODE_ENV", { value: previousNodeEnv, configurable: true, enumerable: true, writable: true });
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  }
}

function test(name: string, fn: () => Promise<void> | void) {
  return Promise.resolve().then(fn).then(
    () => console.log(`ok - ${name}`),
    error => { console.error(`not ok - ${name}`); throw error; },
  );
}

const trial = dominicanRdModuleProgressPayload("module-2", "fr");
const staleSummary: BookingBridgeSummaryJson = {
  product: "YoPratiqo", discipline: "es", courseTitle: "Espagnol", completedModules: [], currentLevel: null,
  strengths: [], difficultyTags: ["not_enough_signal"], suggestedTeacherFocus: [], lastActivityDate: null, companion: null,
};

function consentRow(bookingId: string, granted: boolean): Row {
  return {
    booking_id: bookingId, student_id: learner, teacher_id: "booked", consent_granted: granted,
    consent_granted_at: granted ? "2026-11-30T00:00:00Z" : null, shared_language: granted ? "es" : null,
    summary_version: granted ? BOOKING_BRIDGE_SUMMARY_VERSION : null, summary: granted ? staleSummary : null,
    updated_at: "2026-11-30T00:00:00Z",
  };
}

async function checkRefresh() {
  const now = new Date("2026-12-08T15:00:00Z");
  const fake = new FakeRest();
  fake.tables.bookings = [
    booking(ids.upcoming, "confirmed", new Date(now.getTime() + 24 * HOUR)),
    booking(ids.cancelledUpcoming, "cancelled", new Date(now.getTime() + 24 * HOUR)),
    booking(ids.withdrawnUpcoming, "pending_payment", new Date(now.getTime() + 24 * HOUR)),
    booking(ids.later, "confirmed", new Date(now.getTime() + 30 * HOUR)),
    booking(ids.racing, "confirmed", new Date(now.getTime() + 24.5 * HOUR)),
  ];
  fake.tables.booking_yopratiqo_learning_summaries = [
    consentRow(ids.upcoming, true), consentRow(ids.cancelledUpcoming, true), consentRow(ids.withdrawnUpcoming, false),
    consentRow(ids.later, true), consentRow(ids.racing, true),
  ];
  fake.tables.yopratiqo_progress_snapshots = [{
    ...trial, id: "snap", user_id: learner, progress_state: "completed", last_activity_at: "2026-12-07T10:00:00Z",
    completed_at: "2026-12-07T10:00:00Z", summary_version: "yopratiqo-progress-v1",
  }];
  const summaryOf = (id: string) => fake.rows("booking_yopratiqo_learning_summaries").find(row => row.booking_id === id)!;

  await withFakeSupabase(fake, async () => {
    await test("the cron route requires the cron secret", async () => {
      assert.equal((await refreshCron(new Request(`${base}/api/cron/yopratiqo/bridge-refresh`))).status, 401);
      assert.equal((await refreshCron(new Request(base, { headers: { Authorization: "Bearer wrong" } }))).status, 401);
    });

    await test("a learner who withdraws while the refresh runs keeps the withdrawal", async () => {
      fake.beforePatch = (table, params) => {
        if (table === "booking_yopratiqo_learning_summaries" && params.get("booking_id") === `eq.${ids.racing}`) {
          Object.assign(summaryOf(ids.racing), { consent_granted: false, summary: null, shared_language: null, updated_at: "2026-12-08T14:59:59Z" });
        }
      };
      const result = await refreshUpcomingBookingSummaries(fakeAdmin(), now);
      fake.beforePatch = null;
      assert.equal(result.candidates, 3, "cancelled and later bookings are never candidates");
      assert.equal(result.counts.conflict, 1);
      assert.equal(summaryOf(ids.racing).consent_granted, false);
      assert.equal(summaryOf(ids.racing).summary, null);
    });

    await test("the 24-hour refresh rebuilds a consented, eligible booking only", async () => {
      const upcoming = summaryOf(ids.upcoming).summary as BookingBridgeSummaryJson;
      assert.deepEqual(upcoming.completedModules, [trial.module_title]);
      assert.deepEqual([upcoming.strengths, upcoming.difficultyTags, upcoming.currentLevel], [[], ["not_enough_signal"], null]);
      assert.equal(summaryOf(ids.upcoming).consent_granted, true);
      assert.equal(summaryOf(ids.upcoming).shared_language, "es");
    });

    await test("a cancelled booking produces no refresh", () => {
      assert.deepEqual(summaryOf(ids.cancelledUpcoming).summary, staleSummary);
      assert.equal(summaryOf(ids.cancelledUpcoming).updated_at, "2026-11-30T00:00:00Z");
    });

    await test("withdrawn consent blocks the refresh", () => {
      assert.equal(summaryOf(ids.withdrawnUpcoming).summary, null);
      assert.equal(summaryOf(ids.withdrawnUpcoming).consent_granted, false);
    });

    await test("lessons outside the 23–25 hour window are left alone", () => {
      assert.deepEqual(summaryOf(ids.later).summary, staleSummary);
    });

    await test("a second pass with unchanged evidence writes nothing", async () => {
      const before = summaryOf(ids.upcoming).updated_at;
      const again = await refreshUpcomingBookingSummaries(fakeAdmin(), now);
      assert.equal(again.counts.refreshed, 0);
      assert.equal(again.counts.unchanged, 1);
      assert.equal(summaryOf(ids.upcoming).updated_at, before);
    });

    await test("the learner's own read rechecks eligibility after a refresh", async () => {
      const lessonAt = new Date(Date.now() + 24 * HOUR);
      Object.assign(fake.rows("bookings").find(row => row.id === ids.upcoming)!, slotAt(lessonAt));
      const shared = await (await bridgeGet(call("learner"), ctx(ids.upcoming))).json();
      assert.equal(shared.shared, true);
      assert.deepEqual(shared.modules, [trial.module_title]);
      fake.rows("bookings").find(row => row.id === ids.upcoming)!.status = "cancelled";
      const after = await (await bridgeGet(call("learner"), ctx(ids.upcoming))).json();
      assert.equal(after.shared, false);
      assert.deepEqual(after.modules, []);
    });
  });
}

const fakeAdmin = () => getSupabaseAdmin();

async function checkTutorTags() {
  // The lesson started three hours ago and ended two hours ago.
  const started = new Date(Date.now() - 3 * HOUR);
  const fake = new FakeRest();
  fake.tables.bookings = [
    booking(ids.completed, "completed", started),
    booking(ids.cancelledPast, "cancelled", started),
    booking(ids.confirmedPast, "confirmed", started),
  ];
  const handoffs = () => fake.rows("yopratiqo_tutor_review_handoffs");
  const tagUrl = (id: string) => `${base}/api/bookings/${id}/yopratiqo-objectives`;

  await withFakeSupabase(fake, async () => {
    let objective: { courseId: string; moduleId: string; title: string } | undefined;

    await test("the booked tutor sees the booked course catalog after a completed lesson", async () => {
      const res = await objectivesGet(call("teacher", tagUrl(ids.completed)), ctx(ids.completed));
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.canTag, true);
      assert.equal(body.language, "es");
      objective = body.objectives.find((o: { moduleId: string }) => o.moduleId === "module-2");
      assert.ok(objective, "the Dominican module is offered for a Spanish lesson");
      assert.equal(body.objectives.some((o: { courseId: string }) => o.courseId === "japanese-foundations"), false);
    });

    await test("a different teacher and the learner cannot tag", async () => {
      const body = { objectives: [{ courseId: objective!.courseId, moduleId: objective!.moduleId }] };
      assert.equal((await objectivesPost(call("other", tagUrl(ids.completed), body), ctx(ids.completed))).status, 403);
      assert.equal((await objectivesPost(call("learner", tagUrl(ids.completed), body), ctx(ids.completed))).status, 403);
      assert.equal((await objectivesGet(call("other", tagUrl(ids.completed)), ctx(ids.completed))).status, 403);
      assert.equal(handoffs().length, 0);
    });

    await test("a cancelled booking produces no tutor tag", async () => {
      const body = { objectives: [{ courseId: objective!.courseId, moduleId: objective!.moduleId }] };
      assert.equal((await objectivesPost(call("teacher", tagUrl(ids.cancelledPast), body), ctx(ids.cancelledPast))).status, 409);
      assert.equal((await objectivesPost(call("teacher", tagUrl(ids.confirmedPast), body), ctx(ids.confirmedPast))).status, 409);
      assert.equal(handoffs().length, 0);
    });

    await test("objectives outside the booked catalog and extra fields are refused", async () => {
      const jp = japaneseCourseUnits[0];
      for (const body of [
        { objectives: [{ courseId: "japanese-foundations", moduleId: jp.id }] },
        { objectives: [{ courseId: objective!.courseId, moduleId: "not-a-module" }] },
        { objectives: [{ courseId: objective!.courseId, moduleId: objective!.moduleId, title: "Invented" }] },
        { objectives: [{ courseId: objective!.courseId, moduleId: objective!.moduleId }], score: "B2" },
        { objectives: [] },
      ]) {
        assert.equal((await objectivesPost(call("teacher", tagUrl(ids.completed), body), ctx(ids.completed))).status, 400, JSON.stringify(body));
      }
      assert.equal(handoffs().length, 0);
    });

    await test("one completed lesson hands the objective to the learner's next scheduled review", async () => {
      const body = { objectives: [{ courseId: objective!.courseId, moduleId: objective!.moduleId }] };
      const res = await objectivesPost(call("teacher", tagUrl(ids.completed), body), ctx(ids.completed));
      assert.equal(res.status, 200);
      assert.equal(handoffs().length, 1);
      const row = handoffs()[0];
      const lessonEnd = new Date(started.getTime() + 60 * 60_000);
      lessonEnd.setUTCSeconds(0, 0);
      assert.deepEqual(
        [row.student_id, row.teacher_id, row.language, row.objective_title, row.lesson_ended_at, row.review_due_at],
        [learner, "booked", "es", objective!.title, lessonEnd.toISOString(), new Date(lessonEnd.getTime() + 24 * HOUR).toISOString()],
      );
      // Tagging again keeps the original schedule.
      assert.equal((await objectivesPost(call("teacher", tagUrl(ids.completed), body), ctx(ids.completed))).status, 200);
      assert.equal(handoffs().length, 1);

      const readQueue = async (who = "learner", language = "es") =>
        (await tutorReviewsGet(call(who, `${base}/api/yo/tutor-reviews?language=${language}`))).json();
      const beforeReview = await readQueue();
      assert.deepEqual(beforeReview.due, [], "the review is scheduled, not due yet");
      assert.deepEqual(beforeReview.upcoming.map((e: { title: string; dueAt: string }) => [e.title, e.dueAt]), [[objective!.title, row.review_due_at]]);
      const realNow = Date.now;
      Date.now = () => realNow() + 23 * HOUR;
      try {
        const atReview = await readQueue();
        assert.deepEqual(atReview.due.map((e: { title: string; source: string }) => [e.title, e.source]), [[objective!.title, "tutor"]]);
        assert.deepEqual(atReview.upcoming, []);
      } finally { Date.now = realNow; }
      const otherLanguage = await (await tutorReviewsGet(call("learner", `${base}/api/yo/tutor-reviews?language=ja`))).json();
      assert.deepEqual(otherLanguage.due, []);
      const stranger = await (await tutorReviewsGet(call("otherLearner", `${base}/api/yo/tutor-reviews?language=es`))).json();
      assert.deepEqual(stranger.due, []);
      assert.equal((await tutorReviewsGet(call("learner", `${base}/api/yo/tutor-reviews?language=xx`))).status, 400);
    });
  });
}

async function checkRules() {
  await test("tag eligibility and scheduling rules", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    const ended = new Date("2026-12-07T10:00:00Z");
    const base = { bookingTeacherUserId: teacherUser, callerUserId: teacherUser, lessonEndedAt: ended, now };
    assert.deepEqual(tutorTagEligibility({ ...base, bookingStatus: "completed" }), { ok: true });
    assert.equal(tutorTagEligibility({ ...base, bookingStatus: "cancelled" }).ok, false);
    assert.equal((tutorTagEligibility({ ...base, bookingStatus: "completed", callerUserId: otherTeacherUser }) as { status: number }).status, 403);
    assert.equal(tutorTagEligibility({ ...base, bookingStatus: "completed", now: new Date(ended.getTime() + 15 * 24 * HOUR) }).ok, false);
    assert.equal(nextReviewDueAt(ended, now).toISOString(), "2026-12-08T10:00:00.000Z");
    assert.equal(nextReviewDueAt(ended, new Date("2026-12-10T00:00:00Z")).toISOString(), "2026-12-10T00:00:00.000Z");
    assert.equal(parseTutorTagPayload({ objectives: new Array(6).fill({ courseId: "a", moduleId: "b" }) }).ok, false);
  });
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
      GRANT USAGE ON SCHEMA public TO service_role; GRANT SELECT ON public.bookings TO service_role;
    `);
    for (const file of [
      "077_booking_yopratiqo_learning_summaries.sql",
      "078_yopratiqo_progress_snapshots.sql",
      "20261130120000_yopratiqo_server_only_writes.sql",
      "20261201044408_yopratiqo_booking_scoped_summaries.sql",
      "20261207120000_yopratiqo_tutor_review_handoffs.sql",
    ]) {
      await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    }
    await db.query("INSERT INTO auth.users VALUES ($1),($2),($3)", [learner, teacherUser, otherTeacherUser]);
    await db.query("INSERT INTO teachers VALUES ('booked',$1),('other',$2)", [teacherUser, otherTeacherUser]);
    await db.query("INSERT INTO bookings VALUES ($1,$2,'booked','confirmed'),($3,$2,'booked','completed'),($4,$2,'booked','cancelled')",
      [ids.upcoming, learner, ids.completed, ids.cancelledPast]);
    await db.query(
      "INSERT INTO booking_yopratiqo_learning_summaries(booking_id,student_id,teacher_id,consent_granted,consent_granted_at,shared_language,summary_version,summary) VALUES ($1,$2,'booked',true,now(),'es','v2',$3)",
      [ids.upcoming, learner, JSON.stringify({ discipline: "es" })],
    );
    const as = async <T>(user: string, sql: string, params: unknown[] = []) => {
      await db.exec("SET ROLE authenticated");
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [user]);
      try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("RESET ROLE"); }
    };
    const teacherReads = async () => (await as<{ booking_id: string }>(teacherUser, "SELECT booking_id FROM booking_yopratiqo_learning_summaries")).map(r => r.booking_id);

    await test("the teacher read rechecks consent and eligibility at read time", async () => {
      // A refresh only rewrites the summary; the read policy decides visibility on every read.
      await db.query("UPDATE booking_yopratiqo_learning_summaries SET summary=$2 WHERE booking_id=$1", [ids.upcoming, JSON.stringify({ discipline: "es", completedModules: ["Hotel"] })]);
      assert.deepEqual(await teacherReads(), [ids.upcoming]);
      await db.query("UPDATE booking_yopratiqo_learning_summaries SET consent_granted=false WHERE booking_id=$1", [ids.upcoming]);
      assert.deepEqual(await teacherReads(), [], "withdrawn consent hides the refreshed summary");
      await db.query("UPDATE booking_yopratiqo_learning_summaries SET consent_granted=true WHERE booking_id=$1", [ids.upcoming]);
      await db.query("UPDATE bookings SET status='cancelled' WHERE id=$1", [ids.upcoming]);
      assert.deepEqual(await teacherReads(), [], "a cancelled booking hides the refreshed summary");
    });

    const insert = (bookingId: string, teacher: string) => db.query(
      `INSERT INTO yopratiqo_tutor_review_handoffs(booking_id,student_id,teacher_id,language,course_id,module_id,objective_title,lesson_ended_at,review_due_at)
       VALUES ($1,$2,$3,'es','yopratiqo:es:dr','module-2','Hotel',now() - interval '2 days',now() - interval '1 day')`,
      [bookingId, learner, teacher],
    );

    await test("the database refuses tags for cancelled bookings and other teachers", async () => {
      await db.exec("SET ROLE service_role");
      try {
        await assert.rejects(insert(ids.cancelledPast, "booked"), /completed booking/);
        await assert.rejects(insert(ids.completed, "other"), /completed booking/);
        await insert(ids.completed, "booked");
        await assert.rejects(insert(ids.completed, "booked"), /duplicate key/);
      } finally { await db.exec("RESET ROLE"); }
    });

    await test("the learner reads their own handoffs; teachers and clients cannot read or write", async () => {
      assert.equal((await as(learner, "SELECT id FROM yopratiqo_tutor_review_handoffs")).length, 1);
      assert.equal((await as(teacherUser, "SELECT id FROM yopratiqo_tutor_review_handoffs")).length, 0);
      assert.equal((await as(otherTeacherUser, "SELECT id FROM yopratiqo_tutor_review_handoffs")).length, 0);
      await assert.rejects(as(learner, "UPDATE yopratiqo_tutor_review_handoffs SET review_due_at = now() + interval '1 day'"), /permission denied/);
      await assert.rejects(as(learner, "DELETE FROM yopratiqo_tutor_review_handoffs"), /permission denied/);
      await assert.rejects(as(teacherUser, `INSERT INTO yopratiqo_tutor_review_handoffs(booking_id,student_id,teacher_id,language,course_id,module_id,objective_title,lesson_ended_at,review_due_at)
        VALUES ('${ids.completed}','${learner}','booked','es','x','y','z',now(),now() + interval '1 day')`), /permission denied/);
    });
  } finally { await db.close(); }
}

async function main() {
  await checkRules();
  await checkRefresh();
  await checkTutorTags();
  await checkDatabase();
  console.log("Tutor feedback loop passed: refresh, cancellation, withdrawal, tutor ownership and review handoff.");
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
