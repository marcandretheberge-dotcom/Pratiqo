import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { GET as due } from "../../app/api/yo/srs/due/route";
import { POST as submit } from "../../app/api/yo/srs/record/route";
import { POST as importProgress } from "../../app/api/yo/srs/import/route";
import { emptyCourseProgress, recordCourseActivity, serializeCourseProgress } from "../../lib/yo/italian/course/courseProgress";
import { personalizedItalianCatalog as catalog } from "../../lib/yo/personalized/courseData";

function setting(status: Record<string, unknown>, names: string[]) {
  for (const path of names) {
    const value = status[path] ?? path.split(".").reduce<unknown>((object, key) =>
      object && typeof object === "object" ? (object as Record<string,unknown>)[key] : undefined, status);
    if (typeof value === "string" && value) return value;
  }
  throw new Error("Missing disposable Supabase setting: "+names[0]);
}
async function main() {
  assert.ok(process.env.YO_SRS_SANDBOX_STATUS, "the disposable database harness supplies the status file");
  const status = JSON.parse(await readFile(process.env.YO_SRS_SANDBOX_STATUS, "utf8"));
  const url = setting(status, ["API_URL","api.url","api_url"]);
  const service = setting(status, ["SERVICE_ROLE_KEY","auth.service_role_key","service_role_key","SECRET_KEY"]);
  const anon = setting(status, ["ANON_KEY","auth.anon_key","anon_key","PUBLISHABLE_KEY"]);
  assert.ok(["127.0.0.1","localhost","[::1]"].includes(new URL(url).hostname), "only an ephemeral loopback backend is permitted");
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL:url, NEXT_PUBLIC_SUPABASE_ANON_KEY:anon,
    SUPABASE_SERVICE_ROLE_KEY:service, YO_SRS_SERVER_ENABLED:"true" });
  const options = { auth:{ persistSession:false, autoRefreshToken:false, detectSessionInUrl:false } };
  const admin = createClient(url,service,options);
  const password = randomUUID()+randomUUID();
  async function learner() {
    const email = "yo-review-"+randomUUID()+"@example.test";
    const created = await admin.auth.admin.createUser({email,password,email_confirm:true});
    assert.ifError(created.error);
    assert.ok(created.data.user);
    const id = created.data.user.id;
    const profile = await admin.from("profiles").insert({ id,timezone:"America/Toronto" });
    assert.ifError(profile.error);
    return {email,id};
  }
  async function login(email:string) {
    const client = createClient(url, anon, options);
    const {data,error} = await client.auth.signInWithPassword({email,password});
    assert.ifError(error);
    assert.ok(data.session);
    return data.session.access_token;
  }
  const request = (token:string, body?:unknown) => new Request("http://localhost/api/yo/srs/test", {
    method:body ? "POST":"GET", headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    ...(body ? {body:JSON.stringify(body)} : {}),
  });
  async function json(response:Response, expected=200) {
    const result = await response.json();
    assert.equal(response.status, expected, JSON.stringify(result));
    return result;
  }
  const a=await learner(), b=await learner();
  const [deviceA,deviceB,other]=await Promise.all([login(a.email),login(a.email),login(b.email)]);
  assert.notEqual(deviceA, deviceB, "separate GoTrue sessions");
  const itemId = catalog.units[1].activityIds[0];
  const lastWeek = Date.now() - 7*86400000;
  const record = recordCourseActivity(emptyCourseProgress(),catalog,itemId,true,false,lastWeek);
  const payload = {progress:serializeCourseProgress(record)};
  assert.equal((await json(await importProgress(request(deviceA,payload)))).imported,1);
  await json(await importProgress(request(deviceB,payload)),409);
  const [first,second,isolated] = await Promise.all([deviceA,deviceB,other].map(async token=>json(await due(request(token)))));
  assert.deepEqual(first,second);
  assert.equal(isolated.totalDue,0);
  assert.equal(first.totalDue,1);
  assert.equal(first.due[0].itemId,itemId);
  const answer={attemptId:first.due[0].revision,itemId,correct:true,assisted:false,scheduledReview:true};
  assert.equal((await json(await submit(request(other,answer)))).superseded,true);
  const [one,two] = await Promise.all([deviceA,deviceB].map(async token=>json(await submit(request(token,answer)))));
  assert.equal([one,two].filter(result=>result.record).length,1);
  assert.equal([one,two].filter(result=>result.superseded).length,1);
  assert.equal((await json(await submit(request(deviceA,answer)))).superseded,true);
  assert.equal((await json(await due(request(deviceB)))).totalDue,0);
  const item = await admin.from("yo_srs_items").select("attempts,revision").eq("user_id",a.id).eq("item_id",itemId).single();
  assert.ifError(item.error);
  assert.equal(item.data?.attempts,2);
  const xp=await admin.from("yo_learning_events").select("id",{count:"exact",head:true}).eq("user_id",a.id);
  assert.ifError(xp.error);
  assert.equal(xp.count,0);
  const closed=await admin.from("profiles").update({deletion_requested_at:new Date().toISOString()}).eq("id",a.id);
  assert.ifError(closed.error);
  await json(await submit(request(deviceB,answer)),403);
  await json(await due(request(deviceA)),403);
  const delayed=await admin.from("yo_srs_items").update({attempts:3}).eq("user_id",a.id).eq("item_id",itemId);
  assert.equal(delayed.error?.code,"42501");
  await json(await due(request(other)));
  const deleted=await admin.auth.admin.deleteUser(a.id);
  assert.ifError(deleted.error);
  const remains=await admin.from("yo_srs_items").select("id",{count:"exact",head:true}).eq("user_id",a.id);
  assert.ifError(remains.error);
  assert.equal(remains.count,0);
  console.log("Real Supabase Auth, PostgREST and PostgreSQL: two sessions, isolated learner, one-time import, one review, replay, closure and erasure passed.");
}
void main().catch(error => { console.error(error instanceof Error ? error.message : "Authenticated review check failed"); process.exitCode=1; });
