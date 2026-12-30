import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TeacherLearningInsightCard } from "@/components/yo/TeacherLearningInsightCard";
import { YoBookingTeacherBridgeConsent } from "@/components/yo/YoBookingTeacherBridgeConsent";
import { NOTHING_CHOSEN, type PracticeChoice, type PracticeOffer } from "@/lib/yopratiqo/practiceChoices";
import type { BookingBridgeSummaryJson } from "@/lib/yopratiqo/teacherBridgeBookingPersistence";
import { PGlite } from "@electric-sql/pglite";
import { GET, POST } from "@/app/api/bookings/[id]/yopratiqo-bridge/route";
import { GET as previewProgress, POST as saveProgress } from "@/app/api/yo/progress/route";
import { dominicanRdModuleProgressPayload } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { japaneseCourseUnits } from "@/lib/yo/japaneseCourse";
import { bookingBridgeLanguage } from "@/lib/yopratiqo/bookingBridgeLanguage";
import { lessonsForTeacher } from "@/lib/yopratiqo/bookingBridgeProgress";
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
  // What the learner reads and the teacher receives: the skill, then what helps prepare a class.
  const hotel = "Prendre un taxi et s’enregistrer à l’hôtel\nPhrases\u00a0: «\u00a0¿Dónde puedo tomar un taxi?\u00a0» «\u00a0Tengo una reservación.\u00a0» «\u00a0¿A qué hora es el check-out?\u00a0» «\u00a0¿Me puede repetir, por favor?\u00a0»\nGrammaire\u00a0: tengo, necesito et les questions avec dónde et a qué hora";
  const jpLesson = [jp.title.fr, ...jp.goals.map(goal => goal.fr)].join("\n");
  const first = { ...trial, id: "snapshot", user_id: learner, skill_tags: ["listening"], score_band: "developing", difficulty_tags: ["needs_listening_repetition"], last_activity_at: "2026-11-01T01:00:00Z", completed_at: "2026-11-01T01:00:00Z", created_at: "2026-11-01T01:00:00Z", updated_at: "2026-11-01T01:00:00Z", summary_version: "yopratiqo-progress-v1" };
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
  const savedProgress: RecordRow[] = [];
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
        const row = await req.json() as RecordRow;
        assert.equal(row.user_id, learner);
        savedProgress.push(row);
        return json({ ...row, id: "saved" });
      }
      assert.equal(eq("user_id"), learner);
      const modules = url.searchParams.get("module_id") ?? "";
      const states = url.searchParams.get("progress_state");
      return json(snapshots.filter(row => row.user_id === eq("user_id") && row.course_id === eq("course_id")
        && (!states || states.slice(4, -1).split(",").includes(String(row.progress_state)))
        && modules.slice(4, -1).split(",").includes(row.module_id)));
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
    return json([{ booking_id: key, summary: row.summary }]);
  };
  try {
    const oldPayload = parseProgressSnapshotPayload(first);
    assert.ok(oldPayload.ok);
    assert.deepEqual([oldPayload.value.scoreBand, oldPayload.value.skillTags, oldPayload.value.difficultyTags], [null, [], ["not_enough_signal"]]);
    // Real API handler rejects unknown pairs and overlong IDs before a DB write.
    for (const bad of [
      { ...trial, course_id: "not-a-course" },
      { ...trial, module_id: "not-a-module" },
      { ...trial, course_id: "ja-foundations" },
      { ...trial, course_id: "x".repeat(97) },
    ]) {
      assert.equal((await saveProgress(request(bad))).status, 400);
    }
    assert.equal(savedProgress.length, 0);
    assert.equal((await saveProgress(request({ ...trial, module_title: "invented title", user_id: otherTeacher }))).status, 200);
    assert.equal(savedProgress[0].module_title, trial.module_title);
    assert.equal(savedProgress[0].score_band, null);
    assert.equal((await saveProgress(request({ ...trial, course_id: "yopratiqo:es:dr" }))).status, 200);
    assert.equal((await saveProgress(request({ ...trial, course_id: "ja-foundations", module_id: jp.id, module_title: jp.title.fr }))).status, 200);

    // Unknown legacy rows must not displace valid progress or appear in the owner response.
    for (let i = 0; i < 70; i++) snapshots.push({ ...first, module_id: "invalid-" + i });
    const own = await previewProgress(request());
    assert.equal(own.status, 200);
    const { snapshots: ownRows } = await own.json();
    assert.equal(ownRows.length, 3);
    assert.ok(ownRows.every((row: RecordRow) => row.user_id === learner && row.score_band === null));
    assert.ok(ownRows.some((row: RecordRow) => row.course_id === "japanese-foundations"));
    assert.ok(ownRows.some((row: RecordRow) => row.module_id === "module-2"));

    const es = await (await previewProgress(request(undefined, base + "/?bridgeLanguage=es"))).json();
    assert.deepEqual(es.modules, [hotel]);
    // The same lesson in the learner's own language, and an agreement to one text never covers another.
    const en = await (await previewProgress(request(undefined, base + "/?bridgeLanguage=es&locale=en"))).json();
    assert.match(en.modules[0], /^Take a taxi and check in at a hotel\nPhrases: “¿Dónde puedo tomar un taxi\?”/);
    assert.deepEqual((await (await GET(request(undefined, base + "/?locale=en"), ctx(spanish))).json()).offer.modules, en.modules);
    assert.equal((await POST(request({ consent_granted: true, language: "es", locale: "fr", lessons: true, revision: en.revision }), ctx(spanish))).status, 409);
    const jpPreview = await (await GET(request(), ctx(japanese))).json();
    assert.deepEqual([jpPreview.shared, jpPreview.offer.modules], [null, [jpLesson]]);
    // A plain yes, as pages opened before these choices send, agrees to nothing.
    const yes = { consent_granted: true, language: "es", revision: es.revision };
    assert.equal((await POST(request(yes), ctx(spanish))).status, 400);
    assert.equal(records.size, 0);
    const grant = { ...yes, lessons: true };
    assert.equal((await POST(request(grant), ctx(japanese))).status, 409);
    assert.equal((await POST(request(grant), ctx(spanish))).status, 200);
    const summary = records.get(spanish)?.summary as BookingBridgeSummaryJson;
    assert.deepEqual(summary.completedModules, es.modules, "word for word what the learner read");
    assert.deepEqual([summary.strengths, summary.difficultyTags, summary.currentLevel, summary.suggestedTeacherFocus], [[], ["not_enough_signal"], null, []]);
    assert.deepEqual([summary.goals, summary.phrases], [[], []], "agreeing to show lessons says nothing about goals or expressions");
    const rendered = renderToStaticMarkup(createElement(TeacherLearningInsightCard, {
      locale: "fr", insight: {
        id: spanish, generatedAt: first.last_activity_at, sharedByStudentConsent: true,
        progressSummary: { ...summary, consentState: { status: "granted", scope: "summary_only", bookingId: spanish } },
      },
    }));
    for (const line of hotel.split("\n")) assert.ok(rendered.includes(line), line);
    // Only what the learner saw first: the language and these words. Never when.
    assert.deepEqual(Object.keys(summary).sort(), ["companion", "completedModules", "courseTitle", "currentLevel", "difficultyTags", "discipline", "goals", "phrases", "product", "strengths", "suggestedTeacherFocus"]);
    assert.deepEqual([summary.product, summary.discipline, summary.courseTitle, summary.companion], ["YoPratiqo", "es", "Espagnol", null]);
    for (const text of [JSON.stringify(summary), rendered]) assert.doesNotMatch(text, /2026|T01:00|activity[A-Z_]/);
    assert.match(rendered, /restent à évaluer/);
    assert.doesNotMatch(rendered, /Forces|À pratiquer|developing|not enough signal|A1/);
    const oldGrant = { ...records.get(spanish)!, booking_id: japanese, shared_language: null, summary_version: "v1" };
    records.set(japanese, oldGrant);
    const recheck = await (await GET(request(), ctx(japanese))).json();
    assert.deepEqual([recheck.shared, recheck.offer.modules, recheck.offer.choices.length], [null, [jpLesson], 1]);
    // The learner picks expressions of the finished lesson. The server accepts those only, whole or not at all.
    const [phrase, second] = recheck.offer.choices[0].phrases as string[], again = { consent_granted: true, language: "ja", revision: recheck.offer.revision, consentRevision: recheck.consentRevision };
    assert.match(phrase, /[\u3040-\u30ff\u4e00-\u9fff]/);
    const answer = (more: object) => POST(request({ ...again, ...more }), ctx(japanese));
    assert.equal((await answer({ phrases: [phrase, "Call me at 555-0100"] })).status, 409, "no free text reaches a teacher");
    assert.equal((await answer({ phrases: ["¿Dónde puedo tomar un taxi?"] })).status, 409, "nor an expression from another course");
    assert.equal((await answer({ phrases: [phrase], revision: es.revision })).status, 409, "nor a list the learner did not see");
    for (const more of [{}, { phrases: "x" }, { phrases: [{ answer: "x" }] }, { phrases: Array(11).fill(phrase) }, { goals: ["lazy"] }, { goals: ["not_enough_signal"] }, { goals: "x" }, { lessons: "yes" }, { phrases: [], goals: [], lessons: false }]) {
      assert.equal((await answer(more)).status, 400, JSON.stringify(more));
    }
    assert.deepEqual(records.get(japanese), oldGrant, "a refusal changes nothing");
    const said = await answer({ phrases: [phrase, phrase, second], goals: ["speak_with_confidence"] });
    assert.equal(said.status, 200);
    const practice = { goals: ["speak_with_confidence"], phrases: [phrase, second], modules: [] };
    assert.deepEqual((await said.json()).shared, practice, "what was saved comes back");
    const jpSummary = records.get(japanese)?.summary as BookingBridgeSummaryJson;
    assert.deepEqual([jpSummary.goals, jpSummary.phrases, jpSummary.completedModules], [practice.goals, practice.phrases, []], "the lessons were not ticked");
    const jpAgreed = await (await GET(request(), ctx(japanese))).json();
    assert.deepEqual(jpAgreed.shared, practice, "the learner can read again what they shared");
    // Changing it is a new yes, to the current version, and replaces the whole choice.
    assert.equal((await answer({ goals: ["pronounce_better"] })).status, 409, "an older page changes nothing");
    assert.equal((await answer({ goals: ["pronounce_better"], consentRevision: jpAgreed.consentRevision })).status, 200);
    assert.deepEqual((await (await GET(request(), ctx(japanese))).json()).shared, { goals: ["pronounce_better"], phrases: [], modules: [] });
    // A summary agreed to before these choices existed keeps its lessons and never gains anything.
    const lessonsOnly = Object.fromEntries(Object.entries(summary).filter(([key]) => key !== "goals" && key !== "phrases"));
    records.set(spanish, { ...records.get(spanish)!, summary: lessonsOnly });
    assert.deepEqual((await (await GET(request(), ctx(spanish))).json()).shared, { goals: [], phrases: [], modules: es.modules });
    snapshots.push({ ...first, module_id: "module-3", module_title: "Old free-form title" });
    const shared = await (await GET(request(), ctx(spanish))).json();
    assert.equal(shared.confirmed, true);
    assert.deepEqual(shared.shared.modules, es.modules, "a lesson finished later is not added by itself");
    // Agreed before paying: the learner is told the teacher doesn't see it yet.
    bookings[0].status = "pending_payment";
    const waiting = await (await GET(request(), ctx(spanish))).json();
    assert.deepEqual([waiting.shared.modules, waiting.confirmed], [es.modules, false]);
    bookings[0].status = "confirmed";
    assert.equal((await POST(request({ consent_granted: false }), ctx(spanish))).status, 200);
    assert.equal(records.get(spanish)?.summary, null);
    const newPreview = await (await GET(request(), ctx(spanish))).json();
    assert.equal(newPreview.shared, null);
    assert.deepEqual(newPreview.offer.modules, [hotel, (await lessonsForTeacher("es", "fr")).find(lesson => lesson.id === "module-3")!.text]);
    assert.match(newPreview.offer.modules[1], /^Commander un repas et payer\n/);
    assert.equal((await POST(request({ ...grant, consentRevision: shared.consentRevision, revision: newPreview.offer.revision }), ctx(spanish))).status, 409);
    assert.equal((await POST(request({ ...grant, consentRevision: newPreview.consentRevision }), ctx(spanish))).status, 409);
    bookings[0].status = "cancelled";
    assert.equal((await POST(request({ ...grant, consentRevision: newPreview.consentRevision, revision: newPreview.offer.revision }), ctx(spanish))).status, 409);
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
    for (const file of [
      "077_booking_yopratiqo_learning_summaries.sql",
      "078_yopratiqo_progress_snapshots.sql",
      "20261130120000_yopratiqo_server_only_writes.sql",
      "20261201044408_yopratiqo_booking_scoped_summaries.sql",
      "20261204043230_yopratiqo_preserve_progress_completion.sql",
      "20261204044634_yopratiqo_preserve_module_completion.sql",
      "20261204065435_yopratiqo_align_completion_state.sql",
    ]) {
      await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    }
    // As before this change: a date in some rows, one booking still waiting for payment.
    const CONFIRMED_ONLY = "supabase/migrations/20261230120000_yopratiqo_teacher_summary_confirmed_only.sql";
    await db.query("INSERT INTO auth.users VALUES ($1),($2),($3)", [learner, teacher, otherTeacher]);
    // Exercise the actual migration with INSERT ... ON CONFLICT, the same
    // primitive used by the progress route. No application-level pre-read.
    const save = async (state: string, activity: string, completion: string | null) => {
      const { rows } = await db.query<{ progress_state: string; completed_ms: string | null; activity_ms: string }>(
        `INSERT INTO public.yopratiqo_progress_snapshots
          (user_id,course_id,module_id,module_title,discipline,progress_state,last_activity_at,completed_at)
          VALUES ($1,'yopratiqo:es:dr','module-2','Hotel','Languages',$2,$3,$4)
          ON CONFLICT (user_id,course_id,module_id) DO UPDATE SET
            progress_state=excluded.progress_state, completed_at=excluded.completed_at, last_activity_at=excluded.last_activity_at
          RETURNING progress_state,(extract(epoch from completed_at)*1000)::bigint::text AS completed_ms,
            (extract(epoch from last_activity_at)*1000)::bigint::text AS activity_ms`,
        [learner,state,activity,completion],
      );
      return rows[0];
    };
    const firstCompletion = "2026-12-01T01:00:00Z";
    const later = "2026-12-02T01:00:00Z";
    const earlier = "2026-11-30T01:00:00Z";
    await db.exec("SET ROLE service_role");
    assert.equal((await save("started", earlier, null)).progress_state, "started");
    const completed = await save("completed", firstCompletion, firstCompletion);
    assert.equal(completed.completed_ms, String(Date.parse(firstCompletion)));
    assert.equal((await save("completed", later, later)).completed_ms, completed.completed_ms);
    const stale = await save("started", earlier, null);
    assert.equal(stale.progress_state, "completed");
    assert.equal(stale.completed_ms, completed.completed_ms);
    assert.equal(stale.activity_ms, String(Date.parse(later)));
    assert.equal((await save("reviewed", later, null)).progress_state, "reviewed");
    const lateStarted = await save("started", later, null);
    assert.equal(lateStarted.progress_state, "reviewed");
    assert.equal(lateStarted.completed_ms, completed.completed_ms);
    await db.exec("RESET ROLE");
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
    // The proposed migration, exactly as written. Before it, a teacher could read before payment, and read the date.
    const summaryOf = async (id: string) => (await db.query<{ summary: Record<string, unknown> }>("SELECT summary FROM booking_yopratiqo_learning_summaries WHERE booking_id=$1", [id])).rows[0].summary;
    const setStatus = (status: string) => db.query("UPDATE bookings SET status=$2 WHERE id=$1", [spanish, status]);
    await db.query("UPDATE booking_yopratiqo_learning_summaries SET summary = summary || '{\"lastActivityDate\":\"2026-11-01T01:00:00Z\"}' WHERE booking_id=$1", [spanish]);
    const stored = await summaryOf(spanish);
    await setStatus("pending_payment"); assert.deepEqual(await visible(teacher), [spanish], "what the migration changes");
    const sql = await readFile(CONFIRMED_ONLY, "utf8");
    await db.exec(sql); await db.exec(sql); // Running it twice changes nothing more.
    const { lastActivityDate, ...kept } = stored; assert.ok(lastActivityDate);
    assert.deepEqual(await summaryOf(spanish), kept, "only the date is removed");
    for (const status of ["pending_payment", "cancelled", "refunded", "declined", "completed"]) { await setStatus(status); assert.deepEqual(await visible(teacher), [], status); }
    assert.deepEqual(await visible(learner), [spanish, historic], "the learner still sees and can withdraw their own");
    await setStatus("confirmed"); assert.deepEqual(await visible(teacher), [spanish]); assert.deepEqual(await visible(otherTeacher), []);
    // A summary written by older code, with the date, stays hidden.
    await db.query("UPDATE booking_yopratiqo_learning_summaries SET summary = $2 WHERE booking_id=$1", [spanish, stored]); assert.deepEqual(await visible(teacher), []);
    await db.query("UPDATE booking_yopratiqo_learning_summaries SET summary = $2 WHERE booking_id=$1", [spanish, kept]); assert.deepEqual(await visible(teacher), [spanish]);
    await db.query("UPDATE bookings SET status='cancelled' WHERE id=$1", [spanish]);
    assert.deepEqual(await visible(teacher), []);
    await db.query("UPDATE bookings SET status='confirmed' WHERE id=$1", [spanish]);
    await db.query("UPDATE booking_yopratiqo_learning_summaries SET consent_granted=false WHERE booking_id=$1", [spanish]);
    assert.deepEqual(await visible(teacher), []);
  } finally { await db.close(); }
}

/** The card before booking, as the learner reads it. */
function checkCard() {
  const offer: PracticeOffer = { revision: "r", modules: ["Commander à boire\nPhrases : « Un vaso de agua. »\nMots : el mozo", "Suivre un trajet à pied\nPhrases : « Sigo derecho por… »"],
    choices: [{ title: "Commander à boire", phrases: ["Un vaso de agua.", "el mozo"], exercises: {} }, { title: "Suivre un trajet à pied", phrases: ["Sigo derecho por…", "el arco", "a pie"], exercises: {} }] };
  const card = (over: object = {}) => renderToStaticMarkup(createElement(YoBookingTeacherBridgeConsent, {
    locale: "fr", checked: false, onCheckedChange: () => {}, hasYoPratiqoProgress: true, teacherName: "Francis T.", offer,
    suggestions: ["Sigo derecho por…", "Un vaso de agua.", "el arco", "el mozo"], choice: NOTHING_CHOSEN, onChoiceChange: () => {}, ...over,
  }));
  const text = (html: string) => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replaceAll("&#x27;", "'");
  const ticked = (html: string) => html.match(/checked=""/g)?.length ?? 0;
  const fr = card();
  assert.match(text(fr), /^\|Ce que je veux pratiquer avec Francis T\.\|Coche ce qui t’aiderait\. C’est facultatif\.\|Mes objectifs\|Comprendre quand on me parle vite\|/);
  // Three suggestions at first, the others behind one button, then every other expression by lesson.
  assert.match(text(fr), /\|Des expressions de tes leçons\|Sigo derecho por…\|Un vaso de agua\.\|el arco\|Voir plus de suggestions\|＋\|Choisir une autre expression\|Commander à boire\|el mozo\|Suivre un trajet à pied\|a pie\|Montrer aussi mes 2 dernières leçons terminées\|/);
  assert.match(text(fr), /\|Pour ce cours, Francis T\. verra seulement ce que tu coches\. Tes réponses et tes résultats restent privés\. Tu peux retirer le partage dans ta réservation\.\|/);
  assert.match(text(fr), /\|Partager pour ce cours\|Continuer sans partager\|$/);
  assert.equal(ticked(fr), 0, "nothing is ticked for the learner");
  assert.match(fr, /<button[^>]*disabled=""[^>]*>Partager pour ce cours/, "nothing to share yet");
  assert.doesNotMatch(text(fr), /rat[ée]|erreur|indice|difficile|faute|compagnon/i, "a suggestion never says why");
  assert.doesNotMatch(text(fr), /Phrases : « Un vaso de agua/, "the lessons are listed once ticked");
  const choice: PracticeChoice = { goals: ["understand_fast_speech"], phrases: ["el mozo", "Un vaso de agua."], lessons: true };
  const chosen = card({ choice });
  assert.equal(ticked(chosen), 4); assert.match(text(chosen), /Choisir une autre expression \(1 choisie\)|Sigo derecho por…\|Un vaso de agua\.\|el arco\|el mozo/);
  assert.match(text(chosen), /Commander à boire\|Phrases : « Un vaso de agua\. »\|Mots : el mozo/);
  assert.match(chosen, /data-yo-teacher-bridge-share="false"/, "ticking is not agreeing");
  // After the yes: the exact list, and no box left.
  const agreed = card({ choice: { ...choice, phrases: [...choice.phrases, "no longer offered"] }, checked: true });
  assert.match(text(agreed), /^\|Ce que Francis T\. verra\|Mes objectifs\|Comprendre quand on me parle vite\|Expressions à pratiquer\|el mozo\|Un vaso de agua\.\|Leçons terminées\|Commander à boire\|/);
  assert.match(text(agreed), /visible pour Francis T\. une fois la réservation confirmée\.\|Modifier mes choix\|$/);
  assert.doesNotMatch(agreed, /type="checkbox"|no longer offered/);
  const full = card({ choice: { goals: [], lessons: false, phrases: [...Array(9).keys()].map(String).concat("el mozo") } });
  assert.match(text(full), /10 expressions au maximum\./); assert.match(full, /<input[^>]*disabled=""[^>]*\/><span[^>]*>Un vaso de agua/);
  assert.match(text(card({ teacherName: " " })), /avec ton professeur\|/);
  assert.match(text(card({ locale: "en" })), /^\|What I want to practise with Francis T\.\|.*Share for this lesson\|Continue without sharing\|$/);
  assert.match(text(card({ locale: "es" })), /^\|Lo que quiero practicar con Francis T\.\|.*Compartir para esta clase\|Continuar sin compartir\|$/);
  assert.doesNotMatch(card({ hasYoPratiqoProgress: false }), /type="checkbox"/);
}

async function main() {
  checkCard();
  const dashboard = await readFile("components/StudentDashboard.tsx", "utf8");
  assert.match(dashboard, /<BookingSummarySharing\b[^>]*bookingId=\{nextLesson\.bookingId\}/, "The next appointment must offer consent controls");
  assert.match(dashboard, /<BookingSummarySharing\b[^>]*bookingId=\{b\.bookingId\}/, "Each later appointment must offer its own consent controls");
  await checkRoutes();
  await checkDatabase();
  console.log("Booking summary passed for two languages, completion evidence, existing consent, withdrawal and PostgreSQL row visibility.");
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
