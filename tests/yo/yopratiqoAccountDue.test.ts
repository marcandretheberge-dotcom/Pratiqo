import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { GET as due } from "../../app/api/yo/srs/due/route";
import { POST as record } from "../../app/api/yo/srs/record/route";
import { GET as exercise } from "../../app/api/yo/review/exercise/route";
import { findCourseReviewId } from "../../lib/yo/review/courseRegistry";
import { personalizedItalianCatalog as catalog } from "../../lib/yo/personalized/courseData";

async function main() {
  const db = new PGlite();
  const owner = randomUUID(), secondOwner = randomUUID(), origin = "https://review.example.test";
  const item = "it1-u01-l1-read";
  const originalFetch = globalThis.fetch;
  Object.assign(process.env, { YO_SRS_SERVER_ENABLED: "true", NEXT_PUBLIC_SUPABASE_URL: origin,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon", SUPABASE_SERVICE_ROLE_KEY: "test-service" });
  try {
    await db.exec("CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;");
    await db.exec(await readFile("supabase/migrations/20261124155352_yo_srs_server_state.sql", "utf8"));
    await db.query("INSERT INTO auth.users VALUES ($1), ($2)", [owner, secondOwner]);
    await db.exec("SET ROLE service_role");
    await db.query(`INSERT INTO public.yo_srs_items (user_id,item_id,language,course_id,streak,attempts,completed,independent,last_at,next_review_at)
      VALUES ($1,$2,'it','italian-course-a1',0,1,false,false,1,1)`, [owner, item]);

    // Stub only Supabase transport. Exercise selection, request validation, RPC
    // concurrency, the due dates and row revisions use the shipped code and SQL.
    globalThis.fetch = async (input, init) => {
      const req = new Request(input, init), url = new URL(req.url);
      assert.equal(url.origin, origin);
      if (url.pathname === "/auth/v1/user") {
        const id = req.headers.get("authorization") === "Bearer device-other" ? secondOwner : owner;
        return Response.json({ id, aud: "authenticated" });
      }
      assert.equal(req.headers.get("authorization"), "Bearer test-service");
      if (url.pathname === "/rest/v1/profiles") {
        const profileId = url.searchParams.get("id");
        assert.ok(profileId === "eq."+owner || profileId === "eq."+secondOwner);
        return Response.json([{ timezone: "America/Toronto" }]);
      }
      if (url.pathname === "/rest/v1/rpc/yo_srs_commit_attempt") {
        const body = await req.json();
        const result = await db.query<{status:string}>("SELECT public.yo_srs_commit_attempt($1,$2,$3,$4,$5) AS status",
          [body.p_user_id, body.p_attempt_id, body.p_expected_revision, JSON.stringify(body.p_item), JSON.stringify(body.p_events)]);
        return Response.json(result.rows[0].status);
      }
      assert.equal(url.pathname, "/rest/v1/yo_srs_items");
      assert.equal(url.searchParams.get("language"), "eq.it");
      const filter = url.searchParams.get("user_id");
      assert.ok(filter === "eq."+owner || filter === "eq."+secondOwner);
      const user = filter.slice(3);
      if (url.searchParams.has("item_id")) {
        assert.equal(url.searchParams.get("item_id"), "eq."+item);
        const result = await db.query("SELECT * FROM public.yo_srs_items WHERE user_id=$1 AND item_id=$2", [user, item]);
        return Response.json(result.rows);
      }
      assert.match(url.searchParams.get("select") ?? "", /revision/);
      const time = Number(url.searchParams.get("next_review_at")?.slice(4));
      const result = await db.query("SELECT * FROM public.yo_srs_items WHERE user_id=$1 AND next_review_at<=$2 ORDER BY next_review_at,item_id", [user,time]);
      return Response.json(result.rows, { headers: { "Content-Range": "*/"+result.rows.length } });
    };
    const request = (token:string, payload?:object) => new Request("https://learner.example.test/api/yo/srs/due?language=it", {
      method: payload ? "POST" : "GET", headers: { Authorization: "Bearer "+token, "Content-Type":"application/json" },
      ...(payload ? {body:JSON.stringify(payload)} : {}),
    });
    const [deviceA, deviceB] = await Promise.all(["device-A","device-B"].map(async token => (await due(request(token))).json()));
    assert.deepEqual(deviceA, deviceB);
    assert.equal(deviceA.totalDue, 1);
    const row = deviceA.due[0];
    assert.ok(!catalog.units.some(unit => unit.activityIds.includes(item)), "retained fixture must be outside the current plan");
    const ref = findCourseReviewId(catalog, row.itemId);
    const task = await exercise(new Request("https://learner.example.test/api/yo/review/exercise?language=it&item="+ref));
    assert.equal((await task.json()).activity.id, item);
    const response = { attemptId:row.revision, itemId:item, correct:true, assisted:false, scheduledReview:true };
    assert.equal((await (await record(request("device-other",response))).json()).superseded,true);
    const values = await Promise.all(["device-A","device-B"].map(async token => (await record(request(token,response))).json()));
    assert.equal(values.filter(value=>value.record).length,1);
    assert.equal(values.filter(value=>value.superseded).length,1);
    assert.equal((await (await record(request("device-A",response))).json()).superseded,true);
    assert.equal((await (await due(request("device-B"))).json()).totalDue,0);
    assert.equal((await (await due(request("device-other"))).json()).totalDue,0);
    const stored = await db.query<{attempts:number; revision:string}>("SELECT attempts,revision FROM public.yo_srs_items WHERE user_id=$1", [owner]);
    assert.equal(stored.rows[0].attempts,2);
    assert.equal((await (await record(request("device-A",{...response,attemptId:stored.rows[0].revision}))).json()).superseded,true,"an early review cannot advance the due date");
    assert.equal((await db.query("SELECT id FROM public.yo_learning_events")).rows.length,0);
    console.log("Two account sessions reopened a retained exercise. One due revision advanced once, with no XP or other-account changes.");
  } finally {
    globalThis.fetch = originalFetch;
    await db.close();
  }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
