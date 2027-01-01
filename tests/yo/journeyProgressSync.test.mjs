import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { exchangeProgress, progressRequest, validProgress } from "../../lib/yo/trips/progressExchange.ts";

const DAY = 86_400_000;
const start = Date.now() - 45 * DAY;
const cities = { bologne: "it", montevideo: "uy" };
const alice = "a".repeat(64), bob = "b".repeat(64);
const marker = "PRIVATE_DRAFT_NOT_FOR_SYNC";
const fresh = () => ({ week: 1, muted: true, log: {}, tests: {}, seals: {}, cards: {} });
const row = (i, done = false) => ({ i, done, missed: [], notes: {}, text: {}, help: {} });
const read = name => readFileSync(new URL("../../public/voyages/" + name, import.meta.url), "utf8");
const copy = v => JSON.parse(JSON.stringify(v));
const tick = () => new Promise(resolve => setImmediate(resolve));

// Keep storage, cookies and native bridge state separate. Only the real
// server merger is shared between these two simulated installations.
function service() {
  const rows = new Map(), revisions = new Map();
  const get = (owner, city) => rows.get(owner + ":" + cities[city]) ?? null;
  async function exchange(network, body) {
    if (network.offline) throw Error("offline");
    const origin = "http://127.0.0.1";
    const input = await progressRequest(new Request(origin + "/api/yo/travel/progress", {
      method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
    }));
    if (!input) return { status: 400, value: null };
    const { destination, scope, progress } = input;
    if (!network.user || network.user !== scope) return { status: 409, value: null };
    if (!network.consent) return { status: 428, value: { destination, scope, consentRequired: true, progress: null } };
    const key = scope + ":" + destination;
    const canonical = await exchangeProgress(destination, progress, async (revision, value) => {
      const current = revisions.get(key) ?? 0;
      const applied = value !== null && revision === current;
      if (applied) {
        rows.set(key, copy(value));
        revisions.set(key, current + 1);
      }
      return { applied, revision: revisions.get(key) ?? 0, progress: copy(rows.get(key) ?? null) };
    });
    if (network.loseReply && progress !== null) {
      network.loseReply = false;
      throw Error("reply lost after commit");
    }
    return { status: 200, value: copy({ destination, scope, progress: canonical }) };
  }
  return { get, exchange };
}

async function open(t, server, city, {
  native = false, user = alice, seed = fresh(), now = start, offline = false,
  consent = true, ticket = false, modifyReply,
} = {}) {
  const destination = cities[city];
  const network = { user, offline, consent, loseReply: false };
  const timers = new Map(), requests = [], http = [];
  const db = copy(seed);
  let current = true, saved = JSON.stringify(db), sync;
  const currentSave = () => current;
  const save = () => {
    if (!currentSave()) return;
    const next = JSON.stringify(db);
    if (next !== saved) {
      saved = next;
      sync?.queue();
    }
  };
  async function record(body) {
    const wire = copy(body);
    requests.push(wire);
    const result = await server.exchange(network, wire);
    if (modifyReply) result.value = modifyReply(result.value);
    return result;
  }
  const host = native ? {
    reviewScope: user,
    async progress(progress) {
      return (await record({ destination, scope: user, progress })).value;
    },
  } : undefined;
  const ctx = vm.createContext({
    Date: class extends Date { static now() { return now; } },
    AbortController, URLSearchParams, location: { search: "" }, addEventListener() {},
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    document: {
      cookie: !native && user ? "sb-test-auth-token.0=fixture" : "",
      addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    },
    semesterHost: host,
    async fetch(path, options) {
      const { method, credentials, redirect, cache } = options;
      http.push({ path, method, credentials, redirect, cache });
      const { status, value } = await record(JSON.parse(options.body));
      return { status, ok: status === 200, json: async () => value };
    },
  });
  ctx.window = ctx;
  for (const file of [city + "/week.js", "journey.js", city + "/practice-data.js", "practice.js",
    "dialogues/" + city + ".js", "dialogues.js", "progress.js"]) {
    vm.runInContext(read(file), ctx, { filename: file });
  }
  const data = ctx.weekData;
  if (native) {
    // The on-device edition reads the first week from its semester and
    // stamps newly imported lessons with the vocabulary edition.
    data.semester = [data.sessions];
    delete data.sessions;
    ctx.yoWordPlay = {};
  }
  if (ticket) data.tickets = { 1: "u01" };
  const account = user ? {
    destination, scope: user, initial: native ? undefined : { scope: user, destination, cards: [] },
  } : null;
  sync = await ctx.yoProgress.open({ account, native: host, city, data, db, currentSave, save });
  await tick();
  t.after(() => {
    assert.equal(http.length, native ? 0 : requests.length);
    for (const request of http) {
      assert.deepEqual(request, {
        path: "/api/yo/travel/progress", method: "POST", credentials: "same-origin",
        redirect: "error", cache: "no-store",
      });
    }
    for (const body of requests) {
      assert.deepEqual(Object.keys(body).sort(), ["destination", "progress", "scope"]);
      assert.equal(body.scope, user);
      assert.equal(body.destination, destination);
      assert.ok(!JSON.stringify(body).includes(marker));
      if (body.progress === null) continue;
      assert.ok(validProgress(body.progress, destination));
      assert.deepEqual(Object.keys(body.progress).sort(), ["days", "dialogues", "rounds", "sets", "stamp", "v"]);
      assert.ok(Object.values(body.progress).flat(Infinity).every(Number.isSafeInteger));
    }
  });

  // Use the shipped tap game. Identity shuffling makes pick0 the right
  // answer and pick1 a wrong one, including in the six-item first round.
  let html;
  const button = (act, body) => '<button data-act="' + act + '">' + body + '</button>';
  const game = ctx.yoPractice.create({
    data, db, save, currentSave, frame: s => { html = s; }, enter() {}, lang: data.weeks[0].code,
    B: button, line: button, lead: button, p: String, esc: String, it: String, I: () => "",
    player: () => "", shuffle: list => [...list],
  });
  function tap(act) {
    assert.ok(html.includes('data-act="practice:' + act + '"'), "missing " + act);
    game.handle("practice", act, data.weeks[0]);
  }
  function play(answers) {
    game.handle("vocabulary", null, data.weeks[0]);
    tap("challenge");
    tap("start");
    for (const answer of answers) {
      tap(answer ? "pick0" : "pick1");
      tap("next");
    }
  }
  return {
    db, data, requests, network, sync, save, play, state: () => JSON.parse(saved),
    stale() { current = false; },
    due: at => copy(ctx.yoPractice.schedule(db.practice.rounds, at)),
    async flush() {
      await tick();
      for (const [fn, ms] of [...timers]) {
        if (ms > 5000) continue;
        timers.delete(fn);
        await fn();
      }
      await tick();
    },
    async refresh() { await sync?.refresh(); await tick(); },
  };
}

for (const city of Object.keys(cities)) {
  test(city + " alternates real web and native taps through J0, J7, J14 and J30", async t => {
    const server = service();
    const expected = [];
    const days = [0, 7, 14, 30];
    const answers = [[true, false, true, true, false, true], [false, true], [true, true], [true, false]];
    const installations = [fresh(), fresh()];
    for (const [index, offset] of days.entries()) {
      const device = index % 2, now = start + offset * DAY;
      const reader = await open(t, server, city, { seed: installations[device], now, native: !!device });
      assert.equal(reader.requests[0].progress, null);
      assert.deepEqual(reader.state().practice?.rounds ?? [], expected);
      if (index) {
        assert.deepEqual(reader.due(now - 1), { i: index, ready: false, due: now, step: 0 });
        assert.equal(reader.due(now).ready, true);
      }
      reader.play(answers[index]);
      await reader.flush();
      expected.push({ at: now, answers: answers[index] });
      installations[device] = reader.state();
      assert.deepEqual(reader.state().practice.rounds, expected);
      assert.deepEqual(server.get(alice, city).rounds, expected.map(r => [r.at, r.answers.map(Number)]));
    }
    const web = await open(t, server, city, { seed: installations[0], now: start + 31 * DAY });
    assert.deepEqual(web.state().practice.rounds, expected);
    assert.equal(web.due(start + 60 * DAY), null);
    assert.equal(server.get(alice, city === "bologne" ? "montevideo" : "bologne"), null);
  });

  test(city + " restores partial answers after offline phone restart and retries a lost response", async t => {
    const server = service();
    const phone = await open(t, server, city, { native: true, offline: true });
    phone.play([true, false]);
    await phone.flush();
    assert.equal(server.get(alice, city), null);
    assert.deepEqual(phone.state().practice.rounds, [{ answers: [true, false] }]);
    const restarted = await open(t, server, city, { seed: phone.state(), native: true, offline: true });
    restarted.network.offline = false;
    await restarted.refresh();
    assert.deepEqual(server.get(alice, city).rounds, [[0, [1, 0]]]);
    const web = await open(t, server, city);
    assert.equal(web.due(start).step, 2);
    web.network.loseReply = true;
    web.play([false, true, false, true]);
    await web.flush();
    const committed = copy(server.get(alice, city));
    assert.deepEqual(committed.rounds, [[start, [1, 0, 0, 1, 0, 1]]]);
    await web.refresh();
    assert.deepEqual(server.get(alice, city), committed);
    const resumed = await open(t, server, city, { native: true, seed: restarted.state() });
    assert.deepEqual(resumed.state().practice.rounds, web.state().practice.rounds);
    assert.equal(resumed.due(start).due, start + 7 * DAY);
  });

  test(city + " merges completed days, passport, sets and dialogue routes without transferring private data", async t => {
    const server = service();
    const web = await open(t, server, city);
    for (const [j, steps] of web.data.sessions.entries()) {
      web.db.log["1-" + j] = { ...row(steps.length, true), notes: { 0: marker }, text: { 1: marker } };
    }
    web.db.seals[1] = start;
    web.db.cards[marker] = { due: start, box: 0, fr: marker };
    web.db.practice = { v: 1, sets: [0, 2], rounds: [] };
    web.db.dialogues = { v: 1, done: [0, 4], review: [8], cursor: 1, listen: true };
    web.save();
    await web.flush();
    const other = fresh();
    other.log["1-0"] = { ...row(1), notes: { 0: "local" } };
    other.practice = { v: 1, sets: [1], rounds: [] };
    other.dialogues = { v: 1, done: [2], review: [3], cursor: 4, listen: false };
    const phone = await open(t, server, city, { native: true, seed: other, ticket: true });
    const state = phone.state();
    assert.ok(!JSON.stringify(state).includes(marker));
    assert.deepEqual(state.cards, {});
    assert.equal(state.log["1-0"].notes[0], "local");
    for (const [j, steps] of web.data.sessions.entries()) {
      const lesson = state.log["1-" + j];
      assert.equal(lesson.i, steps.length);
      assert.equal(lesson.done, true);
      if (j > 0) assert.equal(lesson.wordEdition, 1);
    }
    assert.equal(state.seals[1], start);
    assert.deepEqual(state.practice.sets.slice().sort(), [0, 1, 2]);
    assert.deepEqual(state.dialogues.done.slice().sort(), [0, 2, 4]);
    assert.deepEqual(state.dialogues.review, [3]);
    assert.equal(state.dialogues.listen, false);
    const again = await open(t, server, city, { seed: web.state() });
    assert.deepEqual(again.state().practice.sets.slice().sort(), [0, 1, 2]);
    assert.deepEqual(again.state().dialogues.done.slice().sort(), [0, 2, 4]);
    assert.equal(again.state().log["1-0"].text[1], marker);
    const locked = await open(t, server, city, { native: true, ticket: true });
    assert.deepEqual(locked.state().log, {});
    assert.deepEqual(locked.state().seals, {});
    assert.equal(locked.state().practice, undefined);
  });

  test(city + " a guest, a declined account and a switched account cannot publish a local result", async t => {
    const server = service();
    const seed = fresh();
    seed.practice = { v: 1, sets: [], rounds: [{ answers: [true] }] };
    for (const native of [false, true]) {
      const guest = await open(t, server, city, { user: null, native, seed });
      await guest.refresh();
      assert.deepEqual(guest.requests, []);
      const blocked = await open(t, server, city, { native, consent: false, seed });
      await blocked.refresh();
      assert.ok(blocked.requests.length > 0);
      assert.ok(blocked.requests.every(req => req.progress === null));
      assert.deepEqual(blocked.state().practice, seed.practice);
      assert.equal(server.get(alice, city), null);
      const aliceReader = await open(t, server, city, { native });
      aliceReader.network.user = bob;
      aliceReader.play([false]);
      await aliceReader.flush();
      assert.equal(server.get(bob, city), null);
      assert.equal(server.get(alice, city), null);
      const bobReader = await open(t, server, city, { user: bob, native });
      assert.equal(bobReader.state().practice, undefined);
    }
  });
}

test("two offline starts preserve one coherent history and a stale tab cannot submit", async t => {
  const server = service();
  const web = await open(t, server, "bologne");
  const phone = await open(t, server, "bologne", { native: true, offline: true });
  web.play([true, false, true, false, true, false]);
  phone.play([false, true, false, true, false, true]);
  await web.flush();
  await phone.flush();
  const canonical = copy(server.get(alice, "bologne"));
  assert.deepEqual(canonical.rounds, [[start, [1, 0, 1, 0, 1, 0]]]);
  phone.network.offline = false;
  await phone.refresh();
  assert.deepEqual(server.get(alice, "bologne"), canonical);
  const reopened = await open(t, server, "bologne", { native: true, seed: phone.state() });
  assert.deepEqual(reopened.state().practice.rounds, web.state().practice.rounds);

  const stale = await open(t, server, "bologne", { now: start + 7 * DAY });
  stale.play([true, true]);
  stale.stale();
  await stale.flush();
  assert.deepEqual(server.get(alice, "bologne"), canonical);
});

test("an unexpected scope or destination never replaces the reader's current lesson", async t => {
  const server = service();
  const initial = fresh();
  initial.log["1-0"] = row(3);
  await open(t, server, "montevideo", { seed: initial });
  assert.equal(server.get(alice, "montevideo").days[0][0], 3);
  for (const change of [{ scope: bob }, { destination: "it" }]) {
    for (const native of [false, true]) {
      const reader = await open(t, server, "montevideo", {
        native, modifyReply: reply => ({ ...reply, ...change }),
      });
      assert.deepEqual(reader.state().log, {});
      assert.ok(reader.requests.every(body => body.progress === null));
    }
  }
});
