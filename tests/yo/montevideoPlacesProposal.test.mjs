// Phase B is only a proposal. This runs the exact SQL written in the document, in a throwaway database.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const doc = readFileSync("docs/yo/PROGRESSION_PAR_PERSONNE_2026-12-29.md", "utf8").replaceAll("\r\n", "\n");
const [, sql] = /```sql\n([\s\S]*?)```/.exec(doc);
const ANA = "aaaaaaaa-0000-4000-8000-000000000001", BEN = "bbbbbbbb-0000-4000-8000-000000000002";

test("an old offline course version never replaces newer progress", async () => {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY); INSERT INTO auth.users VALUES ('${ANA}'), ('${BEN}');` + sql + "SET ROLE service_role;");
  const save = (version, reached, person = ANA, item = "notebook") => db.query("SELECT public.save_yo_montevideo_place($1, $2, $3::smallint, $4::smallint)", [person, item, version, reached]);
  const place = async (version, person = ANA, item = "notebook") => (await db.query("SELECT reached FROM public.yo_montevideo_places WHERE user_id = $1 AND item = $2 AND course_version = $3", [person, item, version])).rows[0]?.reached;

  await save(2, 20);
  // A phone left offline with version 1 comes back, further along or not.
  for (const reached of [3, 34, 1000]) { await save(1, reached); assert.equal(await place(2), 20); }
  assert.equal(await place(1), 1000, "its own place is kept apart");
  // Inside one version: only forward, in any order, as often as the network repeats it.
  for (const reached of [22, 5, 22, 0, 21]) await save(2, reached);
  assert.equal(await place(2), 22);
  await Promise.all([30, 25, 28].map(reached => save(2, reached))); assert.equal(await place(2), 30);
  // A new version starts from nothing: the finished stops of phase A say where to resume.
  assert.equal(await place(3), undefined); await save(3, 4); assert.equal(await place(3), 4); assert.equal(await place(2), 30);
  assert.equal(await place(2, BEN), undefined); await save(2, 1, BEN); assert.equal(await place(2), 30, "one person never changes another's");

  await assert.rejects(save(0, 1), /check constraint/); await assert.rejects(save(2, -1), /check constraint/); await assert.rejects(save(2, 1, ANA, "answer: Via Roma 12"), /check constraint/);
  for (const role of ["anon", "authenticated"]) {
    await db.exec("RESET ROLE; SET ROLE " + role);
    await assert.rejects(db.query("SELECT * FROM public.yo_montevideo_places"), /permission denied/);
    await assert.rejects(save(2, 999), /permission denied/);
  }
  await db.exec(`RESET ROLE; DELETE FROM auth.users WHERE id = '${ANA}'`);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM public.yo_montevideo_places")).rows[0].n, 1, "deleting an account deletes its places");
  await db.exec("DROP FUNCTION public.save_yo_montevideo_place(uuid, text, smallint, smallint); DROP TABLE public.yo_montevideo_places;");
  await db.close();
});
