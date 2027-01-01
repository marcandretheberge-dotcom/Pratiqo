import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const read = file => readFileSync(new URL("../../public/voyages/" + file, import.meta.url), "utf8");
const NOW = Date.UTC(2027, 0, 1, 13), DAY = 86_400_000;
const fresh = () => ({ week: 1, muted: true, log: {}, cards: {}, seals: {}, tests: {} });
const dueCard = () => ({ box: 4, due: NOW - DAY, fr: "Ma traduction", history: [1, 0, 1] });

// Run the public entry point and click its actual controls. Keep the authored
// order, freeze the clock and leave automatic transitions under test control.
async function open(city, state, configure = () => {}) {
  let saved = JSON.stringify(state);
  const root = { querySelectorAll: () => [] }, footer = {}, field = {}, events = {};
  const elements = {
    "#app": root, footer, textarea: field, ".reply textarea": field,
    audio: { pause() {}, addEventListener() {} },
    dialog: { addEventListener() {}, close() {} },
  };
  const ctx = vm.createContext({
    Date: class extends Date { static now() { return NOW; } },
    URLSearchParams, location: { search: "" }, scrollTo() {}, addEventListener() {},
    setTimeout() {}, clearTimeout() {},
    document: {
      querySelector: selector => elements[selector], querySelectorAll: () => [],
      addEventListener(type, handler) { events[type] = handler; },
    },
    localStorage: {
      getItem: () => saved,
      setItem(key, value) { saved = value; },
    },
  });
  ctx.window = ctx;
  vm.runInContext("Math.random = () => 0.999999", ctx);
  for (const [, path] of read(city + "/index.html").matchAll(/<script src="([^"]+)"/g)) {
    if (path === "voyage.js") {
      configure(ctx.weekData, state);
      saved = JSON.stringify(state);
    }
    await vm.runInContext(read(city + "/" + path), ctx, { filename: path });
  }
  function click(act) {
    const html = root.innerHTML + (footer.innerHTML || "");
    assert.ok(html.includes('data-act="' + act + '"'), "Missing action " + act);
    const button = { isConnected: true, dataset: { act }, classList: { add() {} } };
    events.click({ target: { closest: () => button } });
  }
  function submit(text) {
    field.value = text;
    field.oninput();
    click("check");
    assert.equal(footer.className, "good", "The answer must actually be accepted");
  }
  return { click, submit, field, footer, state: () => JSON.parse(saved) };
}

for (const city of ["bologne", "montevideo"]) {
  for (const attempt of ["clean", "hint", "mistake", "new"]) {
    test(city + " voluntary recall leaves the calendar intact · " + attempt, async () => {
      const seed = fresh();
      let term;
      const a = await open(city, seed, data => {
        term = data.weeks[0].lessons[0].terms[0][0];
        if (attempt !== "new") seed.cards[term] = dueCard();
      });
      a.click("book");
      a.click("recall:0");
      if (attempt === "hint") a.click("hint");
      if (attempt === "mistake") {
        a.field.value = "Incorrect";
        a.click("check");
        assert.equal(a.footer.className, "help");
      }
      a.submit(term);
      assert.deepEqual(a.state(), seed);
    });
  }

  for (const attempt of ["new", "due", "legacy due", "assisted", "prior miss"]) {
    test(city + " original lesson introduces a phrase once · " + attempt, async () => {
      const seed = fresh();
      let phrase;
      const a = await open(city, seed, data => {
        const [first, second] = data.sessions;
        const pos = second.findIndex(s => s.phrase && s.kind === "type");
        assert.ok(pos >= 0);
        phrase = second[pos];
        const term = phrase.keys[0];
        const record = { missed: [], help: {}, notes: {}, text: {} };
        seed.log["1-0"] = { ...record, i: first.length, done: true };
        seed.log["1-1"] = { ...record, i: pos, done: false, text: { [pos]: term } };
        if (attempt !== "new") seed.cards[term] = dueCard();
        // Older editions may have the same phrase without a tile bank.
        if (["legacy due", "prior miss", "assisted"].includes(attempt)) delete phrase.words;
        if (attempt === "prior miss") seed.log["1-1"].missed = [pos];
      });
      a.click("start:1");
      if (attempt === "assisted") a.click("hint");
      const term = phrase.keys[0];
      a.submit(term);
      const expected = attempt === "new"
        ? { [term]: { box: 0, fr: phrase.translation || phrase.q, due: NOW + DAY } }
        : seed.cards;
      assert.deepEqual(a.state().cards, expected);
    });
  }
}
