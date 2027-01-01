import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { learnerScope, reviewRequest, validReviews } from "../../lib/yo/trips/reviewExchange.ts";

const origin = "https://www.pratiqo.ca";
const learner = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const scope = createHash("sha256").update("pratiqo:offline:" + learner).digest("hex");
const sample = { destination: "it", scope, changes: [["v1",0,1,1000]] };
function parse(data, headers = {}) {
  return reviewRequest(new Request(origin + "/api/yo/travel/reviews", {
    method: "POST", body: JSON.stringify(data), headers: { origin, "Content-Type": "application/json", ...headers },
  }));
}

test("Only same-origin, bounded, scoped, numbered card changes are accepted", async () => {
  assert.equal(learnerScope(learner), scope);
  assert.notEqual(learnerScope(other), scope);
  assert.deepEqual(await parse({destination:"uy"}), {destination:"uy",changes:[]});
  assert.deepEqual(await parse(sample), sample);
  for (const value of [{...sample,user_id:other},{...sample,notes:[]},{...sample,scope:undefined},
    {...sample,scope:"bad"},{...sample,destination:"elsewhere"},{...sample,changes:Array(2001).fill(sample.changes[0])},
    {...sample,extra:"X".repeat(131072)},null]) assert.equal(await parse(value),null);
  assert.equal(await parse(sample, {origin:"https://other.invalid"}), null);
  assert.equal(await parse(sample, {"content-type":"text/plain"}), null);
  for (const row of [["v0",0,0,1],["s1-5-0-1",0,1,1],["p1-0-0-0",1,0,0],["v501",0,1,1],
    ["v1",-1,1,1],["v1",0,7,1],["v1",0,1,2.5],["v1",0,1,1,"draft"],["v1",1,1,Infinity],
    ["v1",0,1,1],["v3",0,0,Number.MAX_SAFE_INTEGER]]) {
    assert.equal(validReviews([...sample.changes,row],0),false);
  }
  assert.equal(validReviews(sample.changes,1),false);
  assert.equal(validReviews([["v500",2,7,0],["p16-4-99-0",1,2,12],["s2-1-0-1",1,0,3]],1),true);
});

test("Real migration isolates accounts and destinations, merges unrelated cards and refuses stale edits", async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${learner}'), ('${other}');
  `);
  await pg.exec(readFileSync(new URL("../../supabase/migrations/20270101191547_yo_journey_reviews.sql", import.meta.url),"utf8"));
  async function exchange(rows, id = learner, destination = "it") {
    const res = await pg.query("select public.yo_journey_reviews_exchange($1,$2,$3::jsonb) as cards",
      [id, destination, JSON.stringify(rows)]);
    return res.rows[0].cards;
  }
  for (const role of ["anon","authenticated"]) {
    await pg.exec("set role " + role);
    await assert.rejects(exchange([]), /permission denied/);
    await assert.rejects(pg.query("select * from public.yo_journey_reviews"), /permission denied/);
    await assert.rejects(pg.query("delete from public.yo_journey_reviews"), /permission denied/);
    await pg.exec("reset role");
  }
  await pg.exec("set role service_role");
  assert.deepEqual(await exchange([]), []);
  assert.deepEqual(await exchange(sample.changes),[["v1",1,1,1000]]);
  assert.deepEqual(await exchange([["v1",0,0,2]]),[["v1",1,1,1000]]);
  assert.deepEqual(await exchange([["v1",1,2,2000]]),[["v1",2,2,2000]]);
  const next = [["p1-0-1-0",1,1,42],["v1",2,2,2000]];
  assert.deepEqual(await exchange([["v1",1,0,450],["p1-0-1-0",0,1,42]]),next);
  assert.deepEqual(await exchange([["v2",5,2,232]]),next);
  assert.deepEqual(await exchange([],other),[]);
  assert.deepEqual(await exchange([],learner,"uy"),[]);
  for(const bad of [[["v1",2,1,44],["v1",2,2,66]],[["v5",0,7,2]],[["note",0,1,1]],
    [["v1",2,4,40],["v4",0,1,0]],[["v1",0,2,500,"text"]]])await assert.rejects(exchange(bad));
  assert.deepEqual(await exchange([]),next);
  const retired=[next[0],["v1",3,7,0]];
  assert.deepEqual(await exchange([["v1",2,7,0]]),retired);
  assert.deepEqual(await exchange([["v1",2,6,20]]),retired);
  assert.deepEqual(await exchange(sample.changes),retired);
  const full = await exchange(Array.from({length:500},(_,i)=>["v"+(i+1),0,0,10000]),other);
  assert.equal(full.length,500);
  await pg.exec("reset role");
  await pg.query("delete from auth.users where id=$1",[learner]);
  assert.deepEqual(await exchange([]),[]);
  assert.equal((await exchange([],other)).length,500);
});

test("Edition 1 keeps the numeric IDs shared with the offline course", async () => {
  const { runInNewContext } = await import("node:vm");
  const fixtures = {
    bologne: "f6a0da727d1a0bb3bad9bada658c060fad308098d0d015c3af82e43c99a94677",
    montevideo: "3f588cf8fcfaf5bea07144abfa92a5d209ee32e8320b46a497e238c9511a9a83",
  };
  for (const [city, expected] of Object.entries(fixtures)) {
    const ctx = { window: {} };
    for (const file of ["week.js","practice-data.js"]) {
      runInNewContext(readFileSync(new URL("../../public/voyages/" + city + "/" + file, import.meta.url), "utf8"), ctx);
    }
    const terms = ctx.window.yoPracticeData.topics.flatMap(topic => topic.pairs.map(([word]) => word));
    const steps = ctx.window.weekData.sessions.map(day => day.map(s => s.keys?.[0] || ""));
    assert.equal(new Set(terms).size, 500);
    assert.equal(createHash("sha256").update(JSON.stringify([terms,steps])).digest("hex"),expected,
      "Preserve old card IDs with a mapping before changing the edition");
  }
});
