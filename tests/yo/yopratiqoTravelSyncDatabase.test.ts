/**
 * The server travel ledger (migration 20261220120000) on a disposable PGlite
 * database: access, the rules shared with lib/yo/trips/travelPoints.ts, the
 * monthly catch-up, idempotency, two devices racing, and account deletion.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { TRAVEL_POINTS } from "../../lib/yo/trips/travelPoints";
import { italyDestination } from "../../lib/yo/italian/travel/pointStops";

const migration = "supabase/migrations/20261220120000_yo_travel_sync.sql";
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
type State = { result: string; balance: number; movements: { id: string; kind: string; amount: number; at: number }[]; trip: { reached: string[]; stamped: string[] } };

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA auth;
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE TABLE auth.users(id uuid PRIMARY KEY);
    `);
    const sql = await readFile(migration, "utf8");
    await db.exec(sql);
    await db.exec(sql); // re-runnable
    for (let n = 1; n <= 3; n++) await db.query("INSERT INTO auth.users(id) VALUES($1)", [uid(n)]);

    // Access: nothing for anon or authenticated, RLS on, no SECURITY DEFINER.
    const denied = await db.query<{ allowed: boolean }>(`SELECT
      has_table_privilege('authenticated','public.yo_travel_movements','INSERT')
      OR has_table_privilege('authenticated','public.yo_travel_movements','SELECT')
      OR has_table_privilege('anon','public.yo_travel_trips','SELECT')
      OR has_table_privilege('service_role','public.yo_travel_movements','UPDATE')
      OR has_table_privilege('service_role','public.yo_travel_movements','DELETE')
      OR has_function_privilege('authenticated','public.yo_travel_open(uuid,text,timestamptz)','EXECUTE')
      OR has_function_privilege('anon','public.yo_travel_depart(uuid,text,text[],text)','EXECUTE') AS allowed`);
    assert.equal(denied.rows[0].allowed, false, "only the service role touches the ledger, and never rewrites it");
    assert.equal((await db.query<{ ok: boolean }>(`SELECT bool_and(relrowsecurity) AS ok FROM pg_class WHERE relname IN ('yo_travel_movements','yo_travel_trips')`)).rows[0].ok, true);
    assert.equal((await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM pg_proc WHERE proname LIKE 'yo_travel_%' AND prosecdef`)).rows[0].n, 0);
    await db.exec("SET ROLE authenticated");
    await assert.rejects(db.query("SELECT public.yo_travel_open($1,'it')", [uid(1)]), /permission denied/);
    await assert.rejects(db.query("INSERT INTO public.yo_travel_movements(user_id,movement_id,kind,amount) VALUES($1,'purchase:x','purchase',4500)", [uid(1)]), /permission denied/);
    await db.exec("RESET ROLE; SET ROLE service_role");

    const stops = [...italyDestination.stops];
    const open = async (n: number, at: string) => (await db.query<{ s: State }>("SELECT public.yo_travel_open($1,'it',$2::timestamptz) AS s", [uid(n), at])).rows[0].s;
    const depart = async (n: number, stop: string) => (await db.query<{ s: State }>("SELECT public.yo_travel_depart($1,'it',$2::text[],$3) AS s", [uid(n), stops, stop])).rows[0].s;
    const stamp = async (n: number, stop: string) => (await db.query<{ s: State }>("SELECT public.yo_travel_stamp($1,'it',$2) AS s", [uid(n), stop])).rows[0].s;

    // A departure before the wallet exists does nothing.
    assert.equal((await depart(1, "u01")).result, "no_wallet");

    // Welcome points: the same rule as the device engine, once per account.
    let s = await open(1, "2026-12-20T15:00:00Z");
    assert.equal(s.balance, TRAVEL_POINTS.start);
    s = await open(1, "2026-12-21T15:00:00Z");
    assert.equal(s.balance, TRAVEL_POINTS.start, "opening again never gives a second welcome");
    assert.deepEqual(s.movements.map(m => m.id), ["start"]);

    // Order, plane, stamp, hop.
    assert.equal((await depart(1, "u02")).result, "order");
    assert.equal((await depart(1, "nowhere")).result, "unknown_stop");
    s = await depart(1, "u01");
    assert.equal(s.result, "ok");
    assert.equal(s.balance, TRAVEL_POINTS.start - TRAVEL_POINTS.plane);
    assert.deepEqual(s.trip, { reached: ["u01"], stamped: [] });
    assert.equal((await depart(1, "u01")).result, "already", "a revisit is free");
    assert.equal((await depart(1, "u02")).result, "unstamped");
    assert.equal((await stamp(1, "u02")).result, "not_reached");
    assert.equal((await stamp(1, "u01")).result, "ok");
    assert.equal((await stamp(1, "u01")).result, "already");
    s = await depart(1, "u02");
    assert.equal(s.result, "ok");
    assert.equal(s.balance, TRAVEL_POINTS.start - TRAVEL_POINTS.plane - TRAVEL_POINTS.hop);
    assert.deepEqual(s.movements.map(m => m.id), ["start", "it:plane", "it:hop:u02"], "the same movement ids as the device ledger");

    // Two devices tapping the same departure at once: one debit.
    await stamp(1, "u02");
    const racing = await Promise.all([depart(1, "u03"), depart(1, "u03")]);
    assert.deepEqual(racing.map(r => r.result).sort(), ["already", "ok"]);
    s = await open(1, "2026-12-22T00:00:00Z");
    assert.equal(s.movements.filter(m => m.id === "it:hop:u03").length, 1);
    assert.equal(s.balance, 2000 - 1500 - 200 - 200);

    // Not enough points: nothing is written.
    await stamp(1, "u03");
    assert.equal((await depart(1, "u04")).result, "insufficient");
    assert.deepEqual((await open(1, "2026-12-22T00:00:00Z")).trip.reached, ["u01", "u02", "u03"]);

    // Monthly catch-up: four missed months credited once each, clocks going back add nothing.
    s = await open(1, "2027-04-03T10:00:00Z");
    assert.deepEqual(s.movements.filter(m => m.kind === "grant").map(m => m.id), ["grant:2027-01", "grant:2027-02", "grant:2027-03", "grant:2027-04"]);
    assert.equal(s.balance, 100 + 4 * TRAVEL_POINTS.monthly);
    assert.equal((await open(1, "2027-02-01T00:00:00Z")).balance, s.balance);
    assert.equal((await depart(1, "u04")).result, "ok");

    // A paid departure whose arrival was lost (the movement exists, the trip does not) resumes for 0.
    await open(2, "2026-12-20T00:00:00Z");
    await db.query("INSERT INTO public.yo_travel_movements(user_id,movement_id,kind,amount,destination_id,stop_id) VALUES($1,'it:plane','plane',-1500,'it','u01')", [uid(2)]);
    s = await depart(2, "u01");
    assert.equal(s.result, "resumed");
    assert.equal(s.balance, 500, "never charged twice");
    assert.deepEqual(s.trip.reached, ["u01"]);

    // Accounts are separate; reserved kinds keep their sign.
    assert.equal((await open(3, "2026-12-20T00:00:00Z")).balance, 2000);
    await assert.rejects(db.query("INSERT INTO public.yo_travel_movements(user_id,movement_id,kind,amount) VALUES($1,'purchase:bad','purchase',-5)", [uid(3)]), /yo_travel_movements_sign/);
    await assert.rejects(db.query("SELECT public.yo_travel_open(NULL,'it')"), /invalid_request/);

    // Account deletion removes the ledger and the trips.
    await db.exec("RESET ROLE");
    await db.query("DELETE FROM auth.users WHERE id=$1", [uid(1)]);
    const left = await db.query<{ n: number }>("SELECT (SELECT count(*) FROM public.yo_travel_movements WHERE user_id=$1) + (SELECT count(*) FROM public.yo_travel_trips WHERE user_id=$1) AS n", [uid(1)]);
    assert.equal(Number(left.rows[0].n), 0);
    console.log("ok - yo travel sync database");
  } finally {
    await db.close();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
