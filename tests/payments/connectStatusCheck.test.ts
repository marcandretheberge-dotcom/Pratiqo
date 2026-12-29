/** The daily Stripe status check: real Supabase client, fake database answers, no network. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach, beforeEach } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { POST } from "../../app/api/cron/stripe-connect-status/route";
import { checkConnectStatuses } from "../../lib/payments/connectStatusCheck";

type Row = Record<string, unknown> & { id: string };
type Account = Record<string, unknown>;

const NOW = Date.parse("2026-12-29T14:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const at = (daysAgo: number) => new Date(NOW - daysAgo * DAY).toISOString();
const originalFetch = globalThis.fetch;
let rows: Row[] = [];
let writes: string[] = [];
let accounts: Record<string, Account | Error> = {};
let reads: { id: string; options: unknown }[] = [];
let databaseDown: "read" | "write" | null = null;
let beforeWrite: (() => void) | null = null;

const teacher = (n: number, over: object = {}): Row => ({
  id: `t${n}`, name: `PRIVATE ${n}`, deleted_at: null, stripe_account_id: `acct_${n}`,
  stripe_connect_onboarding_complete: true, stripe_connect_charges_enabled: true, stripe_connect_payouts_enabled: true,
  stripe_connect_requirements_due: [], stripe_connect_disabled_reason: null, stripe_connect_last_synced_at: at(21), ...over,
});
const account = (n: number, over: object = {}, requirements: object = {}): Account => ({
  id: `acct_${n}`, details_submitted: true, charges_enabled: true, payouts_enabled: true,
  requirements: { currently_due: [], eventually_due: [], past_due: [], disabled_reason: null, ...requirements }, ...over,
});
const failure = (fields: object) => Object.assign(new Error("PRIVATE acct detail"), fields);

/** Applies the PostgREST filters this check sends, and refuses any it does not know. */
function matches(row: Row, url: URL): boolean {
  for (const [key, value] of url.searchParams) {
    if (["select", "order", "limit"].includes(key)) continue;
    if (key === "or") {
      const cutoff = /^\(stripe_connect_last_synced_at\.is\.null,stripe_connect_last_synced_at\.lt\."([^"]+)"\)$/.exec(value)?.[1];
      assert.ok(cutoff, value);
      const synced = row.stripe_connect_last_synced_at as string | null;
      if (synced !== null && Date.parse(synced) >= Date.parse(cutoff)) return false;
    } else if (value === "is.null") { if (row[key] !== null) return false; }
    else if (value === "not.is.null") { if (row[key] === null) return false; }
    else if (value.startsWith("eq.")) { if (row[key] !== value.slice(3)) return false; }
    else assert.fail(`unexpected filter ${key}=${value}`);
  }
  return true;
}

const stripe = {
  accounts: {
    retrieve: async (id: string, _params: unknown, options: unknown) => {
      reads.push({ id, options });
      const found = accounts[id];
      if (found instanceof Error) throw found;
      if (!found) throw failure({ type: "StripePermissionError", statusCode: 403, code: "account_invalid" });
      return found;
    },
  },
} as unknown as Parameters<typeof checkConnectStatuses>[0]["stripe"];
const admin = () => createClient("https://db.invalid", "service-role-test", { auth: { persistSession: false, autoRefreshToken: false } });
const run = (mode: "report" | "apply", now: () => number = () => NOW) => checkConnectStatuses({ admin: admin(), stripe, now }, mode);

beforeEach(() => {
  rows = []; writes = []; accounts = {}; reads = []; databaseDown = null; beforeWrite = null;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    assert.equal(`${url.host}${url.pathname}`, "db.invalid/rest/v1/teachers", "no other address is contacted");
    const writing = init?.method === "PATCH";
    if (databaseDown === (writing ? "write" : "read")) return Response.json({ message: "PRIVATE down" }, { status: 400 });
    if (writing) { beforeWrite?.(); beforeWrite = null; }
    const found = rows.filter(row => matches(row, url));
    if (writing) {
      const update = JSON.parse(String(init?.body));
      for (const row of found) { Object.assign(row, update); writes.push(row.id); }
    } else {
      assert.equal(url.searchParams.get("order"), "stripe_connect_last_synced_at.asc.nullsfirst", "longest-forgotten first");
      assert.equal(url.searchParams.get("limit"), "200");
    }
    return Response.json(found);
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = originalFetch; });

test("look-only counts exactly what saving would do, and writes nothing", async () => {
  rows = [
    teacher(1),
    teacher(2, { stripe_connect_charges_enabled: false, stripe_connect_last_synced_at: null }),
    teacher(3),
    teacher(4),
    teacher(5, { stripe_connect_requirements_due: ["later"] }),
    teacher(6, { stripe_connect_last_synced_at: at(0.1) }),
    teacher(7, { stripe_account_id: null }),
    teacher(8, { deleted_at: at(1) }),
    teacher(9),
  ];
  accounts = {
    acct_1: account(1), acct_2: account(2),
    acct_3: account(3, { payouts_enabled: false }, { currently_due: ["external_account"], past_due: ["external_account"], disabled_reason: "requirements.past_due" }),
    acct_4: account(4, { future_requirements: { currently_due: ["id_number"], eventually_due: ["id_number"], past_due: [] } }),
    acct_5: account(5, {}, { eventually_due: ["later"] }),
    acct_9: account(9, {}, { currently_due: ["id_number"], eventually_due: ["id_number"] }), // wanted now, not later
  };
  const before = JSON.stringify(rows);
  const looked = await run("report");
  assert.deepEqual(looked, { mode: "report",
    checked: 6, changed: 4, becomeBookable: 1, stopBeingBookable: 3, stopOnlyForLaterInfo: 1, blockedOnlyForLaterInfo: 2,
    unreachable: 0, failed: 0, refreshedElsewhere: 0, incomplete: false,
  });
  assert.equal(JSON.stringify(rows), before); assert.deepEqual(writes, []);
  assert.deepEqual(reads.map(read => read.id).sort(), ["acct_1", "acct_2", "acct_3", "acct_4", "acct_5", "acct_9"], "recent, unlinked and deleted teachers are left alone");
  assert.deepEqual(reads[0].options, { timeout: 8_000, maxNetworkRetries: 1 });

  const saved = await run("apply");
  assert.deepEqual(saved, { ...looked, mode: "apply" }, "the preview tells the truth");
  assert.deepEqual([...writes].sort(), ["t1", "t2", "t3", "t4", "t5", "t9"]);
  assert.equal(rows[1].stripe_connect_charges_enabled, true);
  assert.equal(rows[2].stripe_connect_disabled_reason, "requirements.past_due");
  assert.equal(rows[0].name, "PRIVATE 1", "only status fields are written");
});

test("a newer status or a replaced account is never overwritten", async () => {
  rows = [teacher(1)]; accounts = { acct_1: account(1, { charges_enabled: false }) };
  beforeWrite = () => { rows[0].stripe_connect_last_synced_at = at(0); };
  let summary = await run("apply");
  assert.deepEqual([summary.refreshedElsewhere, summary.checked, summary.stopBeingBookable, writes.length], [1, 0, 0, 0]);
  rows = [teacher(1, { stripe_connect_last_synced_at: null })];
  beforeWrite = () => { rows[0].stripe_account_id = "acct_new"; };
  summary = await run("apply");
  assert.deepEqual([summary.refreshedElsewhere, rows[0].stripe_connect_charges_enabled], [1, true]);
});

test("a missing account or an outage changes nobody and does not stop the others", async () => {
  rows = [teacher(1), teacher(2), teacher(3), teacher(4), teacher(5)];
  accounts = {
    acct_2: failure({ type: "StripeConnectionError" }), acct_3: account(3, { charges_enabled: false }),
    acct_4: account(99), acct_5: { id: "acct_5", deleted: true },
  };
  const summary = await run("apply");
  assert.deepEqual([summary.checked, summary.unreachable, summary.failed], [1, 2, 2]);
  assert.deepEqual(writes, ["t3"]);
  databaseDown = "write"; rows = [teacher(3)];
  assert.equal((await run("apply")).failed, 1);
  databaseDown = "read";
  await assert.rejects(run("report"), /could not be read/);
});

test("a refused key stops the run at once; time and size are bounded", async () => {
  rows = Array.from({ length: 40 }, (_, i) => teacher(i));
  for (let i = 0; i < 40; i++) accounts[`acct_${i}`] = failure({ type: "StripeAuthenticationError", statusCode: 401 });
  await assert.rejects(run("apply"), /refused the site's key/);
  assert.ok(reads.length <= 4); assert.deepEqual(writes, []);
  for (let i = 0; i < 40; i++) accounts[`acct_${i}`] = account(i);
  let clock = NOW;
  const summary = await run("report", () => (clock += 5_000));
  assert.equal(summary.incomplete, true); assert.ok(summary.checked > 0 && summary.checked < 40);
});

test("the address needs the secret, a known mode and a live key, and never leaks details", async () => {
  const names = ["CRON_SECRET", "STRIPE_SECRET_KEY", "VERCEL_ENV", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] as const;
  const saved = names.map(name => process.env[name]);
  const originals = [console.error, console.info] as const;
  const logs: string[] = [];
  console.error = console.info = (...parts: unknown[]) => { logs.push(parts.join(" ")); };
  const call = async (query = "", secret = "right") => {
    const response = await POST(new Request(`https://www.pratiqo.ca/api/cron/stripe-connect-status${query}`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } }));
    return [response.status, await response.json()] as const;
  };
  try {
    delete process.env.CRON_SECRET;
    assert.equal((await call())[0], 401);
    Object.assign(process.env, { CRON_SECRET: "right", STRIPE_SECRET_KEY: "sk_test_not_a_real_key", VERCEL_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "service-role-test" });
    assert.equal((await call("", "wrong"))[0], 401);
    assert.equal((await call("?mode=Apply"))[0], 400);
    assert.deepEqual(await call("?mode=apply"), [503, { ok: false, code: "stripe_unavailable" }]);
    process.env.VERCEL_ENV = "preview";
    const [status, body] = await call();
    assert.deepEqual([status, body.ok, body.mode, body.checked], [200, true, "report", 0], "no mode means look only");
    databaseDown = "read";
    assert.deepEqual(await call(), [503, { ok: false, code: "check_failed" }]);
    assert.doesNotMatch(logs.join("\n"), /PRIVATE|acct_|sk_test/);
  } finally {
    [console.error, console.info] = originals;
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
  }
});

test("the schedule is off by default, looks only by default, and prints no totals publicly", () => {
  const workflow = readFileSync(".github/workflows/stripe-connect-status.yml", "utf8");
  assert.match(workflow, /default: report/);
  assert.match(workflow, /MODE === 'apply' \? 'apply' : 'report'/);
  assert.match(workflow, /vars\.STRIPE_STATUS_CHECK == 'report'/);
  assert.match(workflow, /permissions: \{\}/);
  assert.doesNotMatch(workflow, /uses:|response\.(text|json)\(/);
  assert.doesNotMatch(readFileSync("vercel.json", "utf8"), /stripe-connect-status/);
});
