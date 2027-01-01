import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migrations = new URL("../../supabase/migrations/", import.meta.url);
const files = readdirSync(migrations).filter(name => /^(?:\d+_)?yo_journey_progress\.sql$/.test(name));
assert.equal(files.length, 1);
const sql = readFileSync(new URL(files[0], migrations), "utf8");
const alice = "00000000-0000-4000-8000-000000000001";
const bob = "00000000-0000-4000-8000-000000000002";
const day = 86400000;
const start = Date.now() - 40 * day;
const lengths = { it: [9, 11, 11, 8, 8], uy: [11, 10, 10, 7, 11] };
const fresh = () => ({ v: 1, days: Array.from({length: 5}, () => [0, 0]), stamp: 0, sets: [], dialogues: [], rounds: [] });
const rounds = [
  [start, [0, 1, 0, 1, 1, 0]], [start + 7 * day, [0, 0]],
  [start + 14 * day, [1, 1]], [start + 30 * day, [1, 0]],
];
const completed = city => ({
  ...fresh(), days: lengths[city].map(i => [i, 1]), stamp: start,
  sets: Array.from({length: 100}, (_, i) => i),
  dialogues: Array.from({length: 16}, (_, i) => i),
  rounds: structuredClone(rounds),
});
const expected = (revision = 0, progress = null, applied = false) => ({ revision, progress, applied });

test("the journey progress migration protects learning history across devices", async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bob}');
    -- Match an installation which grants new public objects by default.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);
  await pg.exec(sql);
  const read = async (query, args) => (await pg.query(query, args)).rows[0].result;
  const exchange = (revision = 0, payload = null, city = "it", account = alice) =>
    read("select public.yo_journey_progress_exchange($1,$2,$3,$4::jsonb) as result",
      [account, city, revision, payload === null ? null : JSON.stringify(payload)]);

  await t.test("RLS is active and public clients cannot read, change, or call the RPC", async () => {
    assert.equal(await read("select relrowsecurity as result from pg_class where oid='public.yo_journey_progress'::regclass"), true);
    for (const role of ["anon", "authenticated"]) {
      await pg.exec("set role " + role);
      await assert.rejects(exchange(), { code: "42501" });
      await assert.rejects(exchange(0, fresh()), { code: "42501" });
      await assert.rejects(pg.query("select * from public.yo_journey_progress"), { code: "42501" });
      await assert.rejects(pg.query("update public.yo_journey_progress set progress = '{}'"), { code: "42501" });
      await assert.rejects(pg.query("delete from public.yo_journey_progress"), { code: "42501" });
      await pg.exec("reset role");
    }
    await pg.exec("set role service_role");
    await assert.rejects(pg.query("delete from public.yo_journey_progress"), { code: "42501" });
    await assert.rejects(pg.query("update public.yo_journey_progress set user_id=$1", [bob]), { code: "42501" });
  });

  await t.test("reads are side-effect free, missing revisions cannot create rows", async () => {
    assert.deepEqual(await exchange(), expected());
    assert.deepEqual(await exchange(1, fresh()), expected());
    for (const args of [[-1, fresh()], [null, fresh()], [2 ** 53, fresh()], [1, null],
      [0, fresh(), null], [0, fresh(), "es"], [0, fresh(), "uy", null]]) {
      await assert.rejects(exchange(...args), { code: "22023" });
    }
    await assert.rejects(exchange(0, fresh(), "it", "00000000-0000-4000-8000-000000000003"), { code: "23503" });
    assert.equal(await read("select count(*)::int as result from public.yo_journey_progress"), 0);
  });

  await t.test("invalid or private payloads and early challenges never reach storage", async () => {
    const base = fresh();
    const invalid = [
      1, [], {}, "note", { ...base, notes: [] }, { ...base, v: "1" }, { ...base, v: 2 },
      { ...base, days: base.days.slice(1) }, { ...base, stamp: start },
      { ...base, stamp: -1 }, { ...base, stamp: null }, { ...base, stamp: "0" },
      { ...completed("it"), stamp: Date.now() + day }, completed("uy"),
      ...[[1, 1], [-1, 0], [10, 0], [9, true], [0.5, 0], [0, 2], ["0", 0], [0, 0, "x"], null]
        .map(row => ({ ...base, days: [row, ...base.days.slice(1)] })),
      ...[[100], [-1], [1, 1], [3, 2], ["notes"], [true], [null], [0.5], [{}], ["x".repeat(65536)]]
        .map(sets => ({ ...base, sets })),
      ...[[16], [0, 0], [5, 4], [-1], ["3"], null].map(dialogues => ({ ...base, dialogues })),
      ...[
        null, [[]], [[start, [1, 1]]], [[0, []]], [[0, [null]]], [[0, [true]]], [[0, [1.1]]],
        [[0, [2]]], [[0, ["answer"]]], [[0, [1], "text"]], [[0, rounds[0][1]]],
        [[0, [1]], [0, [1]]], [[-1, rounds[0][1]]], [[Date.now() + day, rounds[0][1]]],
        [[Date.now(), rounds[0][1]], [0, [0]]], [rounds[0], [start + 7 * day - 1, [0, 0]]],
        [...rounds.slice(0, 2), [start + 14 * day - 1, [1, 1]]],
        [...rounds.slice(0, 3), [start + 30 * day - 1, [1, 0]]], [...rounds, rounds[3]],
        [rounds[0], [start + 10 * day, [0, 0]], rounds[2]],
      ].map(rounds => ({ ...base, rounds })),
    ];
    for (const payload of invalid) await assert.rejects(exchange(0, payload), { code: "22023" });
    assert.deepEqual(await exchange(), expected());
  });

  await t.test("two writers get the canonical snapshot and rebase without lost days or duplicate writes", async () => {
    const first = fresh();
    first.days[0] = [9, 1];
    first.rounds.push([0, [0, 1]]);
    const mobile = { ...fresh(), sets: [3], dialogues: [0, 5] };
    assert.deepEqual(await exchange(0, first), expected(1, first, true));
    assert.deepEqual(await exchange(0, mobile), expected(1, first));
    const merged = { ...first, sets: mobile.sets, dialogues: mobile.dialogues };
    assert.deepEqual(await exchange(1, merged), expected(2, merged, true));
    assert.deepEqual(await exchange(1, first), expected(2, merged));
    assert.deepEqual(await exchange(2, merged), expected(2, merged, true));
    assert.deepEqual(await exchange(), expected(2, merged));
    assert.deepEqual(await exchange(0, null, "uy"), expected());
    assert.deepEqual(await exchange(0, null, "it", bob), expected());
    for (const bad of [first, mobile, { ...merged, sets: [] }, { ...merged, dialogues: [5] },
      { ...merged, rounds: [[0, [0]]] }, { ...merged, rounds: [[0, [1, 0, 1]]] },
      { ...merged, days: [[9, 0], ...merged.days.slice(1)] }]) {
      await assert.rejects(exchange(2, bad), { code: "22023" });
    }
    assert.deepEqual(await exchange(), expected(2, merged));
  });

  await t.test("first responses, stamp and actual J7, J14 and J30 dates remain immutable", async () => {
    const full = completed("it");
    let rev = 2;
    for (const [i, round] of rounds.entries()) {
      const history = rounds.slice(0, i);
      if (i) {
        const inProgress = { ...full, rounds: [...history, [0, round[1].slice(0, 1)]] };
        assert.deepEqual(await exchange(rev, inProgress), expected(++rev, inProgress, true));
      }
      const next = { ...full, rounds: [...history, round] };
      assert.deepEqual(await exchange(rev, next), expected(++rev, next, true));
    }
    for (const bad of [{ ...full, stamp: 0 }, { ...full, stamp: start + 1 },
      { ...full, rounds: rounds.slice(0, 3) },
      { ...full, rounds: [...rounds.slice(0, 3), [rounds[3][0] + 1, rounds[3][1]]] },
      { ...full, rounds: [...rounds.slice(0, 3), [rounds[3][0], [0, 1]]] }]) {
      await assert.rejects(exchange(rev, bad), { code: "22023" });
    }
    assert.deepEqual(await exchange(), expected(rev, full));
  });

  await t.test("destinations stay separate and deleting a user removes only their own rows", async () => {
    const uy = completed("uy");
    const other = { ...fresh(), sets: [99] };
    assert.deepEqual(await exchange(0, uy, "uy"), expected(1, uy, true));
    assert.deepEqual(await exchange(0, other, "it", bob), expected(1, other, true));
    assert.deepEqual((await exchange()).progress, completed("it"));
    await pg.exec("reset role");
    await pg.query("delete from auth.users where id=$1", [alice]);
    assert.deepEqual(await exchange(), expected());
    assert.deepEqual(await exchange(0, null, "uy"), expected());
    assert.deepEqual(await exchange(0, null, "it", bob), expected(1, other));
  });
});
