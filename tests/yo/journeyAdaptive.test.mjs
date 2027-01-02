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
  let value = JSON.stringify(state), writes = 0, full = false;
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
      setItem(key, json) { if (full) throw Error("Quota exceeded"); writes++; value = json; },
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
    refuseStorage() { full = true; },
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

// Read the labels the learner sees. Neither a correct choice nor a tile has a
// stable index, and two different buttons can carry the same word.
function buttons(a, kind) {
  return [...a.html().matchAll(/<button\b[^>]*data-act="(due-(?:pick|word):\d+)"[^>]*>([\s\S]*?)<\/button>/g)]
    .filter(([, act]) => act.startsWith("due-" + kind + ":"))
    .map(([, act, body]) => ({
      act, text: body.replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).trim(),
    }));
}

function choice(a, answer, correct = true) {
  const options = buttons(a, "pick");
  assert.ok(options.length >= 2, "expected a choice of answers");
  assert.equal(new Set(options.map(o => o.text)).size, options.length);
  assert.equal(options.filter(o => o.text === answer).length, 1, "missing answer: " + answer);
  return options.find(o => (o.text === answer) === correct).act;
}

function tiles(a, answer) {
  const bank = buttons(a, "word");
  return answer.split(/\s+/).map(word => {
    const i = bank.findIndex(o => o.text === word);
    assert.ok(i >= 0, "missing tile: " + word);
    return bank.splice(i, 1)[0].act;
  });
}

function submit(a, answer) {
  if (buttons(a, "pick").length) return a.click(choice(a, answer));
  for (const act of tiles(a, answer)) a.click(act);
  a.click("due-check");
}

function noSelfRating(a) {
  for (const act of ["due-easy", "due-hard", "due-again"]) {
    assert.ok(!a.has(act));
    a.click(act, true);
  }
}

for (const city of ["bologne", "montevideo"]) {
  test(city + " a failed save blocks hints, feedback and promotion, even on the last interval", () => {
    const db = finish(city).state();
    db.reminders[first] = card(6, 1);
    for (const event of ["due-hint", "due-show", "correct"]) {
      const a = open(city, db, START + DAY);
      a.click("review");
      const pick = choice(a, a.data.sessions[0][0].keys[0]);
      a.refuseStorage();
      a.click(event === "correct" ? pick : event);
      assert.match(a.html(), /Révision interrompue/);
      assert.doesNotMatch(a.html(), /recap-answer|Trouvé sans aide|Cycle terminé/);
      assert.ok(!a.has("due-next"));
      a.click(pick, true);
      assert.deepEqual(a.state(), db);
      assert.equal(a.writes(), 0);
      assert.ok(open(city, db, START + DAY).has("review"));
    }
  });

  test(city + " an identical French translation becomes a contextual question", () => {
    const db = pending(city, []);
    const term = "triste";
    db.cards[term] = { ...card(0, 1), fr: term };
    const a = open(city, db, START + DAY);
    a.click("review");
    assert.doesNotMatch(a.html(), /<h1[^>]*>triste<\/h1>/iu);
    a.click(choice(a, term));
    assert.deepEqual(a.state().cards[term], { ...card(1, 4), fr: term });
  });

  test(city + " an unfinished attempt saves a mistake without starting the review clock", () => {
    const a = open(city, { ...pending(city), log: {} });
    a.click("start:0");
    if (city === "montevideo") a.click("leo-start");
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

  test(city + " one unaided answer per due date advances the calendar through day 205 across reloads", () => {
    const db = finish(city).state();
    const dates = [1, 4, 11, 25, 55, 115, 205];
    for (const [box, date] of dates.entries()) {
      assert.deepEqual(db.reminders[first], card(box, date));
      const now = START + date * DAY;
      const early = open(city, db, now - 1);
      assert.ok(!early.has("review"));
      early.click("review", true);
      assert.ok(!early.has("due-show"));
      early.click("due-pick:0", true);
      assert.equal(early.writes(), 0);

      const a = open(city, db, now);
      const answer = a.data.sessions[0][0].keys[0];
      assert.ok(a.has("review"));
      a.click("book");
      a.click("review");
      const pick = choice(a, answer);
      noSelfRating(a);
      for (const invalid of ["due-next", "due-pick:-1", "due-pick:999", "due-word:0", "due-check"]) {
        a.click(invalid, true);
      }
      assert.equal(a.writes(), 0);
      a.click(pick);
      assert.ok(a.html().includes(answer));
      assert.ok(a.has("due-next"));
      if (box === dates.length-1) delete db.reminders[first];
      else db.reminders[first] = card(box+1, dates[box+1]);
      noSelfRating(a);
      for (const stale of [pick, "due-show", "due-hint"]) a.click(stale, true);
      assert.equal(a.writes(), 1);
      assert.deepEqual(a.state(), db);
      a.click("due-next");
      assert.ok(!a.has("due-show"));
    }
    assert.ok(!open(city, db, START + 400 * DAY).has("review"));
  });

  test(city + " a wrong answer resets to tomorrow, with intervals measured from the actual review", () => {
    let db = finish(city).state();
    for (const [date, correct, box, due] of [
      [1, false, 0, 2], [2, true, 1, 5], [5, true, 2, 12],
      [30, true, 3, 44], [47, false, 0, 48],
    ]) {
      const a = open(city, db, START + date * DAY);
      a.click("review");
      const answer = a.data.sessions[0][0].keys[0];
      const right = choice(a, answer);
      a.click(choice(a, answer, correct));
      assert.ok(a.has("due-next") && a.html().includes(answer));
      assert.equal(buttons(a, "pick").length, 0);
      a.click(right, true);
      assert.equal(a.writes(), 1);
      db = a.state();
      assert.deepEqual(db.reminders[first], card(box, due));
    }
  });

  for (const assistance of ["due-show", "due-hint"]) {
    test(city + " " + assistance + " saves tomorrow immediately, even on the last interval", () => {
      const db = finish(city).state();
      db.reminders[first] = card(6, 1);
      const a = open(city, db, START + 4 * DAY);
      a.click("review");
      const answer = a.data.sessions[0][0].keys[0];
      const right = choice(a, answer);
      a.click(assistance);
      db.reminders[first] = card(0, 5);
      assert.deepEqual(a.state(), db);
      assert.equal(a.writes(), 1);
      assert.ok(!open(city, a.state(), START + 5 * DAY - 1).has("review"));
      assert.ok(open(city, a.state(), START + 5 * DAY).has("review"));
      if (assistance === "due-hint") {
        assert.ok(!a.has("due-next"));
        a.click(choice(a, answer));
      } else {
        assert.equal(buttons(a, "pick").length, 0);
        a.click(right, true);
      }
      noSelfRating(a);
      assert.ok(a.has("due-next") && a.html().includes(answer));
      a.click("due-next");
      assert.equal(a.writes(), 1);
      assert.deepEqual(a.state(), db);
    });
  }

  test(city + " stale tabs, invalid fares and orphaned or malformed reminders cannot grant credit", () => {
    const db = finish(city).state();
    const newer = { ...db, muted: false };
    for (const assistance of [null, "due-show", "due-hint"]) {
      const a = open(city, db, START + DAY);
      a.click("review");
      const action = assistance ?? choice(a, a.data.sessions[0][0].keys[0]);
      a.otherTab(newer);
      a.click(action);
      assert.deepEqual(a.state(), newer);
      assert.equal(a.writes(), 0);
    }

    const b = open(city, db, START + DAY);
    b.data.tickets = { 1: "u02" };
    b.click("review", true);
    assert.ok(!b.has("due-show"));
    assert.equal(b.writes(), 0);
    const expired = open(city, db, START + DAY);
    expired.click("review");
    const pick = choice(expired, expired.data.sessions[0][0].keys[0]);
    expired.data.tickets = { 1: "u02" };
    expired.click(pick);
    assert.equal(expired.writes(), 0);
    assert.deepEqual(expired.state(), db);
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
    const [one, two] = tiles(b, term);
    assert.equal(buttons(b, "pick").length, 0);
    b.click("due-check", true);
    b.click("due-word:999", true);
    b.click(two);
    b.click(two, true);
    b.click("due-check", true);
    assert.equal(b.writes(), 0, "an incomplete or duplicate selection must not grade the card");
    b.click("due-undo");
    b.click(one);
    b.click(two);
    assert.equal(b.writes(), 0);
    b.click("due-check");
    assert.ok(b.has("due-next") && b.html().includes(term));
    const track = b.data.audio[term];
    if (Number.isInteger(track)) assert.ok(b.has("play:" + track));
    else assert.doesNotMatch(b.html(), /data-act="(?:play|slow):/);
    b.click("due-check", true);
    assert.equal(b.writes(), 1);
    assert.deepEqual(b.state().cards[term], { ...card(3, 21), fr });
    assert.deepEqual(b.state().log, a.state().log);
  });
  test(city + " incorrect word order shows the model and resets a mature phrase to tomorrow", () => {
    const db = pending(city, []);
    const phrase = open(city, db).data.sessions[1].find(step => step.phrase);
    const term = phrase.keys[0], fr = phrase.translation;
    db.cards[term] = { ...card(6, 1), fr };
    const a = open(city, db, START + DAY);
    a.click("review");
    for (const action of tiles(a, term).reverse()) a.click(action);
    a.click("due-check");
    assert.ok(a.has("due-next") && a.html().includes(term));
    assert.equal(buttons(a, "word").length, 0);
    a.click("due-check", true);
    a.click("due-undo", true);
    db.cards[term] = { ...card(0, 2), fr };
    assert.deepEqual(a.state(), db);
    assert.equal(a.writes(), 1);
  });

  test(city + " revealing reschedules once and normal or slow model playback never changes the date", () => {
    const db = pending(city, []);
    const [term, fr] = city === "bologne" ? ["Buongiorno, Nina!", "Bonjour, Nina !"] :
      ["¿Y vos, dónde vivís?", "Et toi, où est-ce que tu habites ?"];
    db.cards[term] = { ...card(0, 1), fr };
    const a = open(city, db, START + DAY);
    a.click("review");
    assert.ok(a.html().includes(fr));
    assert.ok(!a.html().includes(term));
    a.click("due-show");
    assert.ok(a.has("due-next") && a.html().includes(term));
    db.cards[term] = { ...card(0, 2), fr };
    assert.deepEqual(a.state(), db);
    const track = a.data.audio[term];
    assert.ok(Number.isInteger(track) && a.data.tracks[track]);
    for (const [action, rate] of [["play", 1], ["slow", .75]]) {
      a.click(action + ":" + track);
      assert.equal(a.audio.src, a.data.tracks[track]);
      assert.equal(a.audio.playbackRate, rate);
    }
    assert.equal(a.writes(), 1);
    assert.deepEqual(a.state(), db);
  });
}

test("two identical words still require two distinct tiles", () => {
  const db = pending("bologne", []);
  const term = "così così", fr = "comme ci comme ça";
  db.cards[term] = { ...card(0, 1), fr };
  const a = open("bologne", db, START + DAY);
  a.click("review");
  const [left, right] = tiles(a, term);
  assert.notEqual(left, right);
  a.click(right);
  a.click(right, true);
  a.click("due-check", true);
  assert.equal(a.writes(), 0);
  a.click(left);
  a.click("due-check");
  db.cards[term] = { ...card(1, 4), fr };
  assert.deepEqual(a.state(), db);
  assert.equal(a.writes(), 1);
});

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
  const batch = Object.keys(db.reminders).sort((x, y) => x.localeCompare(y)).slice(0, 20);
  for (const id of batch) {
    const [, day, step] = id.split("-").map(Number);
    const answer = days[day][step].keys[0];
    submit(b, answer === "A" ? "Sous les portiques" : answer);
    assert.deepEqual(b.state().reminders[id], card(1, 4));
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
