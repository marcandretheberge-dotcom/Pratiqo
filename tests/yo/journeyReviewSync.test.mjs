import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const read = path => readFileSync(new URL("../../public/voyages/" + path, import.meta.url), "utf8");
const NOW = Date.UTC(2027, 0, 1, 13), DAY = 86_400_000;
const alice = "a".repeat(64), bob = "b".repeat(64);
const cities = { bologne: "it", montevideo: "uy" };
const fresh = () => ({ week: 1, log: {}, seals: {}, tests: {}, muted: true, cards: {} });
const tick = () => new Promise(resolve => setImmediate(resolve));
const storageKey = (city, owner) => (owner ? "learner:" + owner + ":" : "") + "yopratiqo.public." + city + ".1";

// A browser and a file-backed reader share only these numbered tuples.
// Compare revisions on the server so that a lost acknowledgement can be retried.
function endpoint() {
  const sessions = new Map();
  function deck(owner, destination) {
    const id = owner + ":" + destination;
    if (!sessions.has(id)) sessions.set(id, new Map());
    return sessions.get(id);
  }
  function exchange(owner, { scope, destination, changes = [] }) {
    if (!owner || (scope && scope !== owner)) return { status: 409 };
    const state = deck(owner, destination);
    for (const [key, expected, box, due] of changes) {
      if (expected === (state.get(key)?.[0] ?? 0)) state.set(key, [expected + 1, box, due]);
    }
    const cards = Array.from(state, ([key, row]) => [key, ...row]);
    return { status: 200, value: { scope: owner, destination, cards } };
  }
  return { deck, exchange };
}

async function open(server, city, { owner = alice, native = false, storage = new Map(), seed, offline = false } = {}) {
  const key = storageKey(city, owner);
  if (seed) storage.set(key, JSON.stringify(seed));
  const root = {}, events = {}, requests = [], timers = new Map();
  const network = { owner, offline, loseReply: false };
  const el = {
    "#app": root, footer: {},
    dialog: { addEventListener() {}, close() { this.open = false; }, showModal() { this.open = true; } },
    audio: { pause() {}, play: async () => {}, addEventListener() {} },
  };
  const record = body => {
    requests.push(structuredClone(body));
    if (network.offline) throw Error("offline");
    const result = server.exchange(network.owner, body);
    if (network.loseReply) {
      network.loseReply = false;
      throw Error("connection lost after commit");
    }
    return result;
  };
  // Native storage already has a learner prefix and must receive the bare course key.
  const address = name => native && owner ? "learner:" + owner + ":" + name : name;
  const store = {
    getItem: name => storage.get(address(name)) ?? null,
    setItem: (name, json) => storage.set(address(name), json),
  };
  const listen = (event, callback) => { (events[event] ??= []).push(callback); };
  const context = vm.createContext({
    Date: class extends Date { static now() { return NOW; } },
    AbortController, URLSearchParams, location: { search: "" }, scrollTo() {}, addEventListener: listen,
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; }, clearTimeout(fn) { timers.delete(fn); },
    document: {
      cookie: !native && owner ? "locale=fr; sb-test-auth-token.0=fixture" : "",
      addEventListener: listen, querySelector: selector => el[selector], querySelectorAll: () => [],
    },
    localStorage: native ? undefined : store,
    semesterHost: native ? {
      ...store, scope: null, reviewScope: owner, send() {},
      async reviews(changes) {
        return record({ destination: cities[city], scope: owner, changes }).value;
      },
    } : undefined,
    async fetch(path, options) {
      assert.equal(native, false);
      assert.equal(path, "/api/yo/travel/reviews");
      assert.equal(options.method, "POST");
      assert.equal(options.credentials, "same-origin");
      assert.equal(options.redirect, "error");
      assert.equal(options.cache, "no-store");
      const { status, value } = record(JSON.parse(options.body));
      return { status, ok: status === 200, json: async () => network.respond ? network.respond(value) : value };
    },
  });
  context.window = context;
  for (const [, src] of read(city + "/index.html").matchAll(/<script src="([^"]+)"/g)) {
    await vm.runInContext(read(city + "/" + src), context, { filename: src });
  }
  await tick();
  const has = act => root.innerHTML.includes('data-act="' + act + '"');
  function click(act) {
    assert.ok(has(act), city + " missing action " + act);
    for (const handler of events.click) handler({ target: { closest: () => ({ isConnected: true, dataset: { act } }) } });
  }
  const first = [...context.yoPracticeData.topics[0].pairs[0]];
  function pick(answer, correct = true) {
    const options = [...root.innerHTML.matchAll(/<button\b[^>]*data-act="(due-pick:\d+)"[^>]*>([\s\S]*?)<\/button>/g)]
      .map(([, act, body]) => ({ act, text: body.replace(/<[^>]+>/g, "").trim() }));
    assert.ok(options.length >= 2);
    assert.equal(options.filter(o => o.text === answer).length, 1);
    click(options.find(o => (o.text === answer) === correct).act);
    assert.ok(has("due-next") && root.innerHTML.includes(answer));
  }
  return {
    network, requests, has, click, first, pick, data: context.weekData, html: () => root.innerHTML,
    state: () => JSON.parse(storage.get(key) ?? "null"),
    async reconnect() {
      network.offline = false;
      for (const handler of events.online) await handler();
      await tick();
    },
    async flush() {
      for (const [fn, ms] of [...timers]) {
        if (ms !== 1500) continue;
        timers.delete(fn);
        await fn();
      }
      await tick();
    },
    reviewWord(correct = true) { click("review"); pick(first[0], correct); },
  };
}

for (const [city, destination] of Object.entries(cities)) {
  test(city + " sends only v1 from the web, then imports an offline phone edit", async () => {
    const server = endpoint();
    const [term, fr] = (await open(server, city, { owner: null })).first;
    const local = fresh();
    local.cards[term] = { box: 0, due: NOW, fr };
    local.cards["local-only"] = { box: 2, due: NOW + DAY, fr: "private" };
    local.log["1-0"] = { i: 0, done: false, missed: [], notes: { 0: "private" }, text: { 0: "draft" }, help: {} };
    const web = await open(server, city, { seed: local });
    assert.deepEqual(web.requests, [{ destination }, { destination, scope: alice, changes: [["v1", 0, 0, NOW]] }]);
    const phone = await open(server, city, { native: true });
    assert.deepEqual(phone.requests, [{ destination, scope: alice, changes: [] }]);
    assert.deepEqual(phone.state().cards, { [term]: { box: 0, due: NOW, fr } });
    assert.deepEqual(phone.state().log, {});
    phone.network.offline = true;
    phone.reviewWord();
    await phone.flush();
    const due = NOW + 3 * DAY;
    assert.deepEqual(phone.state().cards[term], { box: 1, due, fr });
    assert.deepEqual(server.deck(alice, destination).get("v1"), [1, 0, NOW]);
    await phone.reconnect();
    assert.deepEqual(phone.requests.at(-1).changes, [["v1", 1, 1, due]]);
    await web.reconnect();
    assert.deepEqual(web.state().cards[term], { box: 1, due, fr });
    assert.deepEqual(web.state().reviewSync.v1, [2, 1, due]);
    assert.deepEqual(web.state().log, local.log);
    assert.deepEqual(web.state().cards["local-only"], local.cards["local-only"]);
  });

  test(city + " assistance syncs tomorrow before a reply and cannot retire the card after the acknowledgement", async () => {
    const server = endpoint(), remote = server.deck(alice, destination);
    remote.set("v1", [8, 6, NOW]);
    const phone = await open(server, city, { native: true });
    const web = await open(server, city);
    const [term, fr] = web.first;
    web.click("review");
    web.click("due-hint");
    assert.ok(!web.has("due-next"));
    const reset = { box: 0, due: NOW + DAY, fr };
    assert.deepEqual(web.state().cards[term], reset);
    await web.flush();
    assert.deepEqual(web.requests.at(-1).changes, [["v1", 8, 0, NOW + DAY]]);
    assert.deepEqual(remote.get("v1"), [9, 0, NOW + DAY]);
    await phone.reconnect();
    assert.deepEqual(phone.state().cards[term], reset);
    assert.ok(!phone.has("review"));
    const before = web.requests.length;
    web.pick(term);
    await web.flush();
    assert.equal(web.requests.length, before);
    assert.deepEqual(web.state().cards[term], reset);
    assert.deepEqual(web.state().reviewRetired, []);
    assert.deepEqual(web.state().log, {});
    assert.deepEqual(remote.get("v1"), [9, 0, NOW + DAY]);
  });

  test(city + " a first-week edition 0 reminder can retire on a second device without awarding lesson credit", async () => {
    const server = endpoint(), remote = server.deck(alice, destination);
    const source = (await open(server, city, { owner: null })).data.sessions[0];
    const note = source.findIndex(step => step.kind === "note");
    assert.ok(note > 0);
    const seed = fresh();
    seed.log["1-0"] = { i: source.length, done: true, missed: [0], notes: {}, text: {}, help: {} };
    seed.reminders = { "1-0-0": { box: 6, due: NOW } };
    const phone = await open(server, city, { seed, native: true });
    const id = "p1-0-0-0";
    assert.deepEqual(phone.requests.map(req=>req.changes), [[],[[id, 0, 6, NOW]]]);
    // Ignore edition 1, a private writing prompt and unavailable week 2.
    for (const key of ["p1-0-1-1", "p1-0-" + note + "-0", "p2-0-0-0"]) remote.set(key, [1, 3, NOW]);
    const web = await open(server, city);
    assert.deepEqual(web.state().reminders, { "1-0-0": { box: 6, due: NOW, remote: 0 } });
    web.click("review");
    web.pick(source[0].keys[0]);
    assert.ok(web.html().includes(source[0].keys[0]));
    assert.deepEqual(web.state().reviewRetired, [id]);
    await web.flush();
    assert.deepEqual(web.requests.at(-1).changes, [[id, 1, 7, 0]]);
    assert.deepEqual(remote.get(id), [2, 7, 0]);
    assert.deepEqual(web.state().reviewRetired, []);
    assert.deepEqual(web.state().log, {});
    assert.deepEqual(web.state().seals, {});
    await phone.reconnect();
    assert.deepEqual(phone.state().reminders, {});
    assert.deepEqual(phone.state().log, seed.log);
    assert.equal(phone.has("review"), false);
    assert.equal(remote.size, 4);
  });
}

test("the earlier Leo review stays separate from the new door vocabulary", async () => {
  const server = endpoint(), deck = server.deck(alice, "uy");
  const id = "p1-0-8-0", seed = fresh();
  deck.set(id, [1, 1, NOW]);
  seed.cards["la puerta"] = { box: 0, fr: "la porte", due: NOW + DAY };
  const web = await open(server, "montevideo", { seed });
  web.click("review");
  assert.ok(!web.html().includes('class="voice"'));
  web.pick("Me llamo Leo. Estoy en la puerta.");
  await web.flush();
  assert.deepEqual(deck.get(id), [2, 2, NOW + 7 * DAY]);
  assert.deepEqual(web.state().cards["la puerta"], seed.cards["la puerta"]);
  assert.deepEqual(web.state().log, {});
});

test("server revisions settle a stale offline edit and a lost acknowledgement without a duplicate advance", async () => {
  const server = endpoint(), deck = server.deck(alice, "it");
  deck.set("v1", [4, 1, NOW]);
  const storage = new Map();
  const web = await open(server, "bologne", { storage });
  const phone = await open(server, "bologne", { native: true });
  web.network.offline = true;
  web.reviewWord(false);
  await web.flush();
  phone.network.loseReply = true;
  phone.reviewWord();
  await phone.flush();
  const due = NOW + 7 * DAY;
  assert.deepEqual(deck.get("v1"), [5, 2, due]);
  assert.deepEqual(phone.state().reviewSync.v1, [4, 1, NOW]);
  await phone.reconnect();
  assert.deepEqual(phone.requests.at(-1), phone.requests.at(-2));
  assert.deepEqual(phone.state().reviewSync.v1, [5, 2, due]);
  const reopened = await open(server, "bologne", { storage });
  assert.deepEqual(reopened.requests.at(-1).changes, [["v1", 4, 0, NOW + DAY]]);
  assert.deepEqual(reopened.state().cards[web.first[0]], { box: 2, due, fr: web.first[1] });
  assert.deepEqual(deck.get("v1"), [5, 2, due]);
});

test("guest saves, account switches and the same card number in two journeys stay separate", async () => {
  const server = endpoint(), storage = new Map();
  const guest = await open(server, "bologne", { owner: null, storage, seed: fresh() });
  const guestKey = storageKey("bologne", null), saved = storage.get(guestKey);
  assert.deepEqual(guest.requests, []);
  server.deck(alice, "it").set("v1", [1, 0, NOW]);
  server.deck(alice, "uy").set("v1", [2, 1, NOW + DAY]);
  server.deck(bob, "it").set("v1", [3, 2, NOW + DAY]);
  const aliceIt = await open(server, "bologne", { storage });
  const aliceUy = await open(server, "montevideo", { storage });
  aliceIt.click("review");
  aliceIt.click("due-show");
  aliceIt.network.owner = bob;
  await aliceIt.flush();
  const bobIt = await open(server, "bologne", { owner: bob, storage });
  assert.deepEqual(server.deck(alice, "it").get("v1"), [1, 0, NOW]);
  assert.deepEqual(bobIt.state().reviewSync.v1, [3, 2, NOW + DAY]);
  assert.deepEqual(aliceUy.state().reviewSync.v1, [2, 1, NOW + DAY]);
  assert.deepEqual(aliceIt.state().cards[aliceIt.first[0]], { box: 0, due: NOW + DAY, fr: aliceIt.first[1] });
  const calls = aliceIt.requests.length;
  await aliceIt.flush();
  assert.equal(aliceIt.requests.length, calls);
  assert.equal(storage.get(guestKey), saved);
  assert.equal(storage.size, 4);
});

test("a late reply cannot overwrite work saved by another tab", async () => {
  const server = endpoint(), storage = new Map();
  server.deck(alice, "it").set("v1", [1, 0, NOW]);
  const web = await open(server, "bologne", { storage });
  let release;
  web.network.respond = value => new Promise(resolve => { release = () => resolve(value); });
  web.reviewWord();
  const saving = web.flush();
  await tick();
  const newer = { ...web.state(), muted: false, pairs: { 1: NOW } };
  storage.set(storageKey("bologne", alice), JSON.stringify(newer));
  release();
  await saving;
  assert.deepEqual(web.state(), newer);
});

test("untrusted, incomplete or stale responses leave the accepted calendar untouched", async () => {
  const server = endpoint(), deck = server.deck(alice, "uy");
  deck.set("v1", [4, 2, NOW]);
  const web = await open(server, "montevideo");
  const before = web.state();
  deck.set("v1", [5, 3, NOW + 14 * DAY]);
  for (const patch of [
    { scope: bob }, { destination: "it" }, { cards: null },
    { cards: [["v1", 5, 7, NOW]] }, { cards: [["v1", 5, 7, 0], ["v1", 6, 2, NOW]] },
    { cards: [["v1", 5, 7, 0], ["private", 1, 0, NOW]] }, { cards: [["v1", 3, 7, 0]] },
  ]) {
    web.network.respond = reply => ({ ...reply, ...patch });
    await web.reconnect();
    assert.deepEqual(web.state(), before);
  }
  delete web.network.respond;
  await web.reconnect();
  assert.deepEqual(web.state().reviewSync.v1, deck.get("v1"));
});

for (const native of [false,true]) {
  test((native?"Phone":"Website") + " keeps existing cards local until the learner consents", async () => {
    const server=endpoint(), submit=server.exchange;
    let allowed=false;
    server.exchange=(owner,body)=>allowed?submit(owner,body):{
      status:428,value:{scope:owner,destination:body.destination,cards:[],consentRequired:true},
    };
    const seed=fresh();
    seed.cards["Ciao!"]={fr:"Salut !",box:0,due:NOW};
    const learner=await open(server,"bologne",{native,seed});
    learner.click("book");
    assert.match(learner.html(),/confirme ton accord/);
    if(!native)assert.match(learner.html(),/mon-parcours\?reprendre=%2Fvoyages%2Fbologne%2Findex.html/);
    assert.deepEqual(learner.state(),seed);
    await learner.flush();
    assert.equal(learner.requests.length,1);
    assert.deepEqual(learner.requests[0].changes??[],[]);
    assert.equal(server.deck(alice,"it").size,0);
    allowed=true;
    await learner.reconnect();
    assert.deepEqual(server.deck(alice,"it").get("v1"),[1,0,NOW]);
    assert.equal(learner.state().reviewSync.v1[0],1);
  });
}

for (const [city, destination] of Object.entries(cities)) {
  test(city + " a simulated login changes the visible challenge history and keeps the guest's four rounds separate", async () => {
    const server = endpoint(), storage = new Map();
    const practice = { v: 1, sets: [0], rounds: [0, 7, 14, 30].map((d, i) => ({
      at: NOW - (30 - d) * DAY,
      answers: i ? [true, false] : [true, false, true, true, false, true],
    })) };
    const guestDb = { ...fresh(), practice };
    const guest = await open(server, city, { owner: null, storage, seed: guestDb });
    assert.deepEqual(guest.state().practice, practice);
    assert.equal(guest.requests.length, 0);
    server.deck(alice, destination).set("v1", [1, 0, NOW]);
    const account = await open(server, city, { storage });
    assert.equal(account.state().practice, undefined);
    account.reviewWord();
    await account.flush();
    assert.deepEqual(server.deck(alice, destination).get("v1"), [2, 1, NOW + 3 * DAY]);
    assert.equal(account.state().practice, undefined);
    assert.ok(account.requests.every(request => !JSON.stringify(request).includes("answers")));
    const returned = await open(server, city, { owner: null, storage });
    assert.deepEqual(returned.state(), guestDb);
    assert.equal(returned.requests.length, 0);
    const sameAccount = await open(server, city, { storage });
    assert.equal(sameAccount.state().cards[account.first[0]].box, 1);
    assert.equal(sameAccount.state().practice, undefined);
  });
}
