/**
 * The browser sync (travelSync.ts) against the real database functions of
 * migration 20261220120000 on PGlite, with the server's response parser in
 * between: website and app see the same balance and trip, a device's
 * departures before sign-in are replayed once, and nothing is paid twice.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { italyDestination } from "../../lib/yo/italian/travel/pointStops";
import { parseTravelState, type TravelState } from "../../lib/yo/trips/travelAccount";
import { syncTravelAccount, type TravelApi } from "../../lib/yo/trips/travelSync";
import { depart, freshLedger, freshTrip, pointsBalance, stampStop, TRAVEL_POINTS } from "../../lib/yo/trips/travelPoints";

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const it = italyDestination;
const DEC = Date.UTC(2026, 11, 20);

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`CREATE SCHEMA auth; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE TABLE auth.users(id uuid PRIMARY KEY);`);
    await db.exec(await readFile("supabase/migrations/20261220120000_yo_travel_sync.sql", "utf8"));
    for (let n = 1; n <= 3; n++) await db.query("INSERT INTO auth.users(id) VALUES($1)", [uid(n)]);
    await db.exec("SET ROLE service_role");

    let calls = 0;
    const api = (n: number): TravelApi => ({
      async open(destination) {
        calls++;
        const r = await db.query<{ s: unknown }>("SELECT public.yo_travel_open($1,$2,'2026-12-20T12:00:00Z') AS s", [uid(n), destination.id]);
        return parseTravelState(r.rows[0].s, destination);
      },
      async act(action, destination, stop) {
        calls++;
        const r = action === "depart"
          ? await db.query<{ s: unknown }>("SELECT public.yo_travel_depart($1,$2,$3::text[],$4) AS s", [uid(n), destination.id, [...destination.stops], stop])
          : await db.query<{ s: unknown }>("SELECT public.yo_travel_stamp($1,$2,$3) AS s", [uid(n), destination.id, stop]);
        return parseTravelState(r.rows[0].s, destination);
      },
    });

    // A learner travels signed out on the website: plane to Bologna, Parma, both cities passed.
    let device = { ledger: freshLedger(DEC), trip: freshTrip(it) };
    device = depart(device.ledger, it, device.trip, "u01", DEC);
    device = { ...device, trip: stampStop(device.trip, "u01") };
    device = depart(device.ledger, it, device.trip, "u02", DEC);
    device = { ...device, trip: stampStop(device.trip, "u02") };
    assert.equal(pointsBalance(device.ledger), 300);

    // First sign-in: the account takes the two departures and the two stamps.
    const first = await syncTravelAccount({ api: api(1), destination: it, owner: uid(1), device, deviceOwner: null, passed: new Set() });
    assert.ok(first);
    assert.deepEqual(first.replayed, ["u01", "u02"]);
    assert.equal(first.claimDevice, true);
    assert.equal(pointsBalance(first.state.ledger), 300, "same balance as on the device: the device's welcome points are not added twice");
    assert.deepEqual(first.state.trip.reached, ["u01", "u02"]);
    assert.deepEqual(first.state.trip.stamped, ["u01", "u02"]);

    // The app on a phone, nothing saved there: the same balance and trip.
    const phone = await syncTravelAccount({ api: api(1), destination: it, owner: uid(1), device: null, deviceOwner: null, passed: new Set() });
    assert.ok(phone);
    assert.equal(pointsBalance(phone.state.ledger), 300);
    assert.deepEqual(phone.state.trip, first.state.trip);

    // The website syncs again: nothing replayed, nothing paid twice.
    const again = await syncTravelAccount({ api: api(1), destination: it, owner: uid(1), device, deviceOwner: uid(1), passed: new Set() });
    assert.ok(again);
    assert.deepEqual(again.replayed, []);
    assert.equal(pointsBalance(again.state.ledger), 300);

    // On the phone, the learner leaves for Modena: the website sees it.
    const leave = await api(1).act("depart", it, "u03");
    assert.equal(leave?.result, "ok");
    const web = await api(1).open(it);
    assert.deepEqual(web?.trip.reached, ["u01", "u02", "u03"]);
    assert.equal(pointsBalance(web!.ledger), 300 - TRAVEL_POINTS.hop);

    // A city passed on this device stamps it in the account, so the next departure opens everywhere.
    const stamped = await syncTravelAccount({ api: api(1), destination: it, owner: uid(1), device: null, deviceOwner: null, passed: new Set(["u03"]) });
    assert.deepEqual(stamped?.state.trip.stamped, ["u01", "u02", "u03"]);

    // The same browser, now signed in as someone else: the first learner's departures are not replayed.
    const other = await syncTravelAccount({ api: api(2), destination: it, owner: uid(2), device, deviceOwner: uid(1), passed: new Set() });
    assert.ok(other);
    assert.deepEqual(other.replayed, []);
    assert.equal(other.claimDevice, false);
    assert.equal(pointsBalance(other.state.ledger), TRAVEL_POINTS.start);
    assert.deepEqual(other.state.trip.reached, []);

    // A stop carried over from before the points (no debit on the device) is not replayed.
    const carried = { ledger: freshLedger(DEC), trip: { ...freshTrip(it), reached: ["u01"], stamped: ["u01"], carriedOver: ["u01"] } };
    const third = await syncTravelAccount({ api: api(3), destination: it, owner: uid(3), device: carried, deviceOwner: null, passed: new Set() });
    assert.deepEqual(third?.replayed, []);
    assert.deepEqual(third?.state.trip.reached, []);

    // A server that cannot be reached: null, and the screen writes nothing.
    const down: TravelApi = { open: async () => null, act: async () => null };
    assert.equal(await syncTravelAccount({ api: down, destination: it, owner: uid(1), device, deviceOwner: null, passed: new Set() }), null);

    // The parser refuses a state that does not add up.
    const bad = { result: "ok", balance: 999, movements: [{ id: "start", kind: "start", amount: 2000, at: DEC }], trip: { reached: [], stamped: [] } };
    assert.equal(parseTravelState(bad, it), null);
    assert.equal(parseTravelState({ ...bad, balance: 2000, trip: { reached: ["u02"], stamped: [] } }, it), null, "reached must follow travel order");
    const good: TravelState | null = parseTravelState({ ...bad, balance: 2000 }, it);
    assert.equal(good?.trip.carriedOver.length, 0);
    assert.ok(calls > 10);

    // The route answers 404 while the travel server is off.
    delete process.env.YO_TRAVEL_SERVER_ENABLED;
    const route = await import("../../app/api/yo/travel/route");
    assert.equal((await route.GET(new Request("http://localhost/api/yo/travel?destination=it"))).status, 404);
    assert.equal((await route.POST(new Request("http://localhost/api/yo/travel", { method: "POST", body: "{}" }))).status, 404);
    console.log("ok - yo travel sync between devices");
  } finally {
    await db.close();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
