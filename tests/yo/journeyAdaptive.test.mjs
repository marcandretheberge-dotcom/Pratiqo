import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const read = file => readFileSync(new URL("../../public/voyages/" + file, import.meta.url), "utf8");
const DAY = 86_400_000, START = Date.UTC(2027, 0, 1, 13);
const secret = "EXAMPLE_PRIVATE_DRAFT";

// Load the actual public scripts in document order. A new instance simulates a
// page reload and can only recover state that reached the storage boundary.
function open(city, state, now = START) {
  let value = JSON.stringify(state), writes = 0;
  const root = {}, events = {};
  const elements = {
    "#app": root, footer: {},
    dialog: { addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; } },
    audio: { pause() {}, play: async () => {}, addEventListener() {} },
  };
  const ctx = vm.createContext({
    Date: class extends Date { static now() { return now; } },
    URLSearchParams, location: { search: "" }, scrollTo() {}, addEventListener() {}, clearTimeout,
    document: {
      querySelector: selector => elements[selector], querySelectorAll: () => [],
      addEventListener: (type, fn) => { events[type] = fn; },
    },
    localStorage: {
      getItem: () => value,
      setItem(key, json) { writes++; value = json; },
    },
  });
  ctx.window = ctx;
  for (const [, script] of read(city + "/index.html").matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(read(city + "/" + script), ctx, { filename: script });
  }
  const html = () => root.innerHTML;
  const has = act => html().includes('data-act="' + act + '"');
  function click(act, force = false) {
    if (!force) assert.ok(has(act), "missing " + act + " in " + html().replace(/<[^>]+>/g, " ").slice(0, 160));
    events.click({ target: { closest: () => ({ isConnected: true, dataset: { act }, classList: { add() {} } }) } });
    assert.doesNotMatch(html(), /<textarea|<input|contenteditable/i);
    assert.ok(!html().includes(secret));
  }
  return {
    click, html, has, data: ctx.weekData, audio: elements.audio,
    state: () => JSON.parse(value), writes: () => writes,
    otherTab(next) { value = JSON.stringify(next); },
  };
}

function pending(city, missed = [0], help = {}) {
  const data = JSON.parse(read(city + "/week.js").trim().slice("window.weekData=".length, -1));
  const i = data.sessions[0].length;
  const record = { i, missed, help, done: false, notes: { [i-1]: secret }, text: { 1: secret } };
  return {
    week: 1, muted: true, cards: {}, tests: {}, seals: {}, log: { "1-0": record },
    practice: { v: 1, sets: [0], rounds: [] },
  };
}

function finish(city, db = pending(city)) {
  const a = open(city, db);
  a.click("start:0");
  assert.equal(a.state().log["1-0"].done, true);
  return a;
}

const card = (box, day) => ({ box, due: START + day * DAY });
const first = "1-0-0";

for (const city of ["bologne", "montevideo"]) {
  test(city + " an unfinished attempt saves a mistake without starting the review clock", () => {
    const a = open(city, { ...pending(city), log: {} });
    a.click("start:0");
    const firstStep = a.data.sessions[0][0];
    a.click("pick:" + firstStep.choices.findIndex(c => !firstStep.keys.includes(c)));
    a.click("exit");
    const db = a.state();
    assert.deepEqual(db.log["1-0"].missed, [0]);
    assert.equal(db.log["1-0"].help[0], true);
    assert.deepEqual(db.reminders ?? {}, {});
    assert.ok(!open(city, db, START + 7 * DAY).has("review"));
  });

  test(city + " missed or assisted prompts enter tomorrow's review once. Notes and immediate retries do not", () => {
    const db = pending(city, [0, 0], { 0: true, 1: true, 2: false });
    const r = db.log["1-0"];
    r.missed.push(r.i-1);
    r.help[r.i-1] = true;
    const a = finish(city, db);
    r.done = true;
    db.reminders = { [first]: card(0, 1), "1-0-1": card(0, 1) };
    assert.deepEqual(a.state(), db);
    a.click("recap-play");
    a.click("recap-pick:0");
    a.click("recap-next");
    a.click("home");
    a.click("book");
    assert.ok(!a.has("review"));
    assert.match(a.html(), /Prochaine révision/);
    assert.deepEqual(a.state(), db);
    const b = open(city, db, START + DAY);
    b.click("book");
    b.click("recap:0");
    b.click("recap-play");
    b.click("recap-pick:0");
    assert.deepEqual(b.state(), db);
  });

  test(city + " due dates survive reloads through day 205 and only a revealed card accepts one rating", () => {
    let db = finish(city).state();
    const dates = [1, 4, 11, 25, 55, 115, 205];
    for (const [box, date] of dates.entries()) {
      assert.deepEqual(db.reminders[first], card(box, date));
      const now = START + date * DAY;
      const early = open(city, db, now - 1);
      assert.ok(!early.has("review"));
      early.click("review", true);
      assert.ok(!early.has("due-show"));
      assert.equal(early.writes(), 0);

      const a = open(city, db, now);
      const answer = a.data.sessions[0][0].keys[0];
      assert.ok(a.has("review"));
      a.click("book");
      a.click("review");
      assert.ok(!a.html().includes(answer));
      assert.ok(!a.has("due-easy"));
      a.click("due-easy", true);
      a.click("due-show");
      assert.ok(a.html().includes(answer));
      assert.ok(a.has("due-hard") && a.has("due-again"));
      assert.equal(a.writes(), 0);
      a.click("due-easy");
      if (box === dates.length-1) delete db.reminders[first];
      else db.reminders[first] = card(box+1, dates[box+1]);
      a.click("due-again", true);
      assert.equal(a.writes(), 1);
      assert.deepEqual(a.state(), db);
      a.click("due-next");
      assert.ok(!a.has("due-show"));
    }
    assert.ok(!open(city, db, START + 400 * DAY).has("review"));
  });

  test(city + " hard retains the interval. A lapse steps back and late answers start from today", () => {
    let db = finish(city).state();
    for (const [date, grade, box, due] of [
      [1, "again", 0, 2], [2, "easy", 1, 5], [5, "easy", 2, 12],
      [30, "hard", 2, 37], [39, "again", 1, 42],
    ]) {
      const a = open(city, db, START + date * DAY);
      a.click("review");
      a.click("due-show");
      a.click("due-" + grade);
      db = a.state();
      assert.deepEqual(db.reminders[first], card(box, due));
    }
  });

  test(city + " stale tabs, invalid fares and orphaned or malformed reminders cannot grant credit", () => {
    const db = finish(city).state();
    const a = open(city, db, START + DAY);
    a.click("review");
    a.click("due-show");
    const newer = { ...db, muted: false };
    a.otherTab(newer);
    a.click("due-easy");
    assert.deepEqual(a.state(), newer);
    assert.equal(a.writes(), 0);

    const b = open(city, db, START + DAY);
    b.data.tickets = { 1: "u02" };
    b.click("review", true);
    assert.ok(!b.has("due-show"));
    assert.equal(b.writes(), 0);
    for (const invalid of [
      { ...db, log: {} },
      { ...db, reminders: { "1-0-999": card(0, 1) } },
      { ...db, reminders: { [first]: card(-1, 1) } },
      { ...db, reminders: { [first]: card(7, 1) } },
    ]) {
      const c = open(city, invalid, START + DAY);
      c.click("review", true);
      assert.ok(!c.has("due-show"));
      assert.equal(c.writes(), 0);
    }
  });

  test(city + " a scheduled phrase keeps its deadline and never substitutes a different recording", () => {
    const db = pending(city, []);
    const day = open(city, db).data.sessions[1];
    const i = day.findIndex(s => s.phrase);
    const term = day[i].keys[0], fr = day[i].translation;
    db.log["1-0"].done = true;
    db.log["1-1"] = { i: day.length, missed: [i], help: {}, text: {}, notes: {}, done: false };
    db.cards[term] = { ...card(2, 7), fr };
    const a = open(city, db);
    a.click("start:1");
    assert.deepEqual(a.state().cards, db.cards);
    assert.deepEqual(a.state().reminders ?? {}, {});
    const b = open(city, a.state(), START + 7 * DAY);
    b.click("review");
    b.click("due-show");
    assert.ok(b.html().includes(term));
    const track = b.data.audio[term];
    if (Number.isInteger(track)) assert.ok(b.has("play:" + track));
    else assert.doesNotMatch(b.html(), /data-act="(?:play|slow):/);
    assert.equal(b.writes(), 0);
    b.click("due-easy");
    assert.deepEqual(b.state().cards[term], { ...card(3, 21), fr });
    assert.deepEqual(b.state().log, a.state().log);
  });
  test(city + " a recorded card plays the exact model at both speeds without rescheduling", () => {
    const db = pending(city, []);
    const [term, fr] = city === "bologne" ? ["Buongiorno, Nina!", "Bonjour, Nina !"] :
      ["¿Y vos, dónde vivís?", "Et toi, où est-ce que tu habites ?"];
    db.cards[term] = { ...card(0, 1), fr };
    const a = open(city, db, START + DAY);
    a.click("review");
    assert.ok(a.html().includes(fr));
    assert.ok(!a.html().includes(term));
    a.click("due-show");
    assert.ok(a.html().includes(term));
    const track = a.data.audio[term];
    assert.ok(Number.isInteger(track) && a.data.tracks[track]);
    for (const [action, rate] of [["play", 1], ["slow", .75]]) {
      a.click(action + ":" + track);
      assert.equal(a.audio.src, a.data.tracks[track]);
      assert.equal(a.audio.playbackRate, rate);
    }
    assert.equal(a.writes(), 0);
    assert.deepEqual(a.state(), db);
  });
}

test("a large backlog is split into 20-card rounds and duplicate answers share one slot per session", () => {
  const city = "bologne";
  let db = pending(city, []);
  const days = open(city, db).data.sessions;
  for (const [j, steps] of days.entries()) {
    const missed = steps.flatMap((s, i) => s.kind === "note" || s.phrase ? [] : [i]);
    db.log["1-" + j] = { i: steps.length, done: false, missed, text: {}, help: {}, notes: {} };
    const a = open(city, db);
    a.click("start:" + j);
    db = a.state();
  }
  // The learner came across "Sono di Montréal." twice on the first day.
  assert.deepEqual(db.reminders["1-0-2"], card(0, 1));
  assert.ok(!db.reminders["1-0-5"]);
  const total = Object.keys(db.reminders).length;
  assert.ok(total > 20);
  const b = open(city, db, START + DAY);
  b.click("review");
  for (let i = 0; i < 20; i++) {
    b.click("due-show");
    b.click("due-easy");
    b.click("due-next");
  }
  assert.ok(!b.has("due-show"));
  const changed = Object.values(b.state().reminders).filter(r => r.box === 1);
  assert.equal(changed.length, 20);
  const c = open(city, b.state(), START + DAY);
  c.click("review");
  assert.ok(c.has("due-show"));
  assert.deepEqual(c.state().log, db.log);
});
