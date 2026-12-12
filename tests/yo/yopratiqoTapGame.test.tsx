/**
 * TapGame answer loop: tap to check, hint after a first miss, answer revealed
 * after a second, helped vs first-try counts, review at the end, keyboard
 * shortcuts and the end-of-game summary.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://pratiqo.example/yo/langues/espagnol/voyage/uruguay/palacio-salvo" });
let now = 1_000_000;
const bindings = {
  window: dom.window, document: dom.window.document, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement,
  HTMLButtonElement: dom.window.HTMLButtonElement, Event: dom.window.Event, KeyboardEvent: dom.window.KeyboardEvent,
  StorageEvent: dom.window.StorageEvent, localStorage: dom.window.localStorage,
  requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0), cancelAnimationFrame: (id: number) => clearTimeout(id),
  IS_REACT_ACT_ENVIRONMENT: true,
};
for (const [key, value] of Object.entries(bindings)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
Date.now = () => now;
const React = require("react") as typeof import("react");
const { render, act, cleanup, fireEvent, screen } = require("@testing-library/react") as typeof import("@testing-library/react");
const { TapGame } = require("@/components/yo/practice/TapGame") as typeof import("@/components/yo/practice/TapGame");
import type { TapRound } from "@/lib/yo/practice/tapRounds";

const t = (fr: string) => ({ fr, en: fr, es: fr });
const rounds: TapRound[] = [
  { kind: "quiz", prompt: t("Dis bonjour"), answer: "Buen día", alternatives: ["Chau", "Gracias"], hint: t("On le dit le matin.") },
  { kind: "word", prompt: t("la place"), answer: "la plaza", alternatives: ["la puerta", "la estatua"] },
];
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); });
const option = (text: string) => screen.getAllByRole("button").find(b => b.textContent?.includes(text) && b.closest(".yt-options"))!;
const tap = async (text: string) => { now += 1000; await act(async () => { fireEvent.click(option(text)); }); };
const stored = (id: string) => JSON.parse(localStorage.getItem("yopratiqo:tap-game:v1:" + id) ?? "null");

async function mount(id: string, onComplete?: () => void, resume = false) {
  if (!resume) localStorage.clear();
  localStorage.setItem("yo.practice.auto-next.v1", "off");
  const view = render(React.createElement(TapGame, { rounds, gameId: id, language: "es-UY", locale: "fr", onComplete, cheers: ["¡Bárbaro!"] }));
  await settle();
  return view;
}

test("a hint survives reload and a checked answer cannot earn credit twice", async () => {
  const id = "resume-help";
  try {
    await mount(id);
    await tap("Chau");
    cleanup();
    await mount(id, undefined, true);
    await tap("Buen día");
    assert.match(document.body.textContent ?? "", /Trouvé !/);
    assert.equal(stored(id).firstTry, 0);
    assert.equal(stored(id).helped, 1);
    cleanup();
    await mount(id, undefined, true);
    assert.equal((option("Buen día") as HTMLButtonElement).disabled, true);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Continuer/ })); });
    assert.equal(stored(id).position, 1);
    assert.equal(stored(id).helped, 1);
    assert.equal(stored(id).firstTry, 0);
  } finally { cleanup(); }
});

test("an already finished legacy checkpoint retains its first-attempt result and onwards link", async () => {
  localStorage.clear();
  localStorage.setItem("yopratiqo:tap-game:v1:legacy-checkpoint", JSON.stringify({ position: 3, review: [1] }));
  try {
    render(React.createElement(TapGame, { rounds, gameId: "legacy-checkpoint", language: "ko", locale: "en",
      checkpoint: true, completion: React.createElement("a", { href: "/next" }, "Next stop") }));
    await settle();
    assert.match(screen.getByTestId("yo-checkpoint-result").textContent ?? "", /Correct on the first try · 1\/2/);
    assert.equal(screen.getByRole("link", { name: "Next stop" }).getAttribute("href"), "/next");
  } finally { cleanup(); }
});

test("revealing the answer in review never awards the stamp, by click or Enter", async () => {
  const id = "review-stamp";
  let stamps = 0;
  const enter = async () => { now += 1000; await act(async () => { fireEvent.keyDown(window, { key: "Enter" }); }); };
  try {
    await mount(id, () => { stamps++; });
    await tap("Chau"); await tap("Gracias"); await enter();
    await tap("la plaza"); await enter();
    for (const retry of ["button", "enter"]) {
      await tap("Chau"); await tap("Gracias");
      assert(screen.queryByText("La bonne réponse"));
      assert(!screen.queryByRole("button", {name:"Continuer"}), "review cannot advance past a reveal");
      if (retry === "button") await act(async () => { fireEvent.click(screen.getByRole("button", {name:"Réessayer"})); });
      else await enter();
      assert.equal(stamps, 0);
      assert.equal(stored(id).position, 2);
      assert.equal((option("Buen día") as HTMLButtonElement).disabled, false);
    }
    await tap("Buen día"); await enter();
    assert.equal(stamps, 1);
    assert(screen.queryByText("Partie terminée"));
  } finally { cleanup(); }
});

test("a first miss shows a hint, keeps playing, and sends the round to review", async () => {
  await mount("miss");
  await tap("Chau");
  assert.equal(option("Chau").getAttribute("data-state"), "wrong");
  assert.equal((option("Chau") as HTMLButtonElement).disabled, true);
  assert.match(document.body.textContent ?? "", /Pas tout à fait\. On le dit le matin\./);
  assert.equal(screen.queryByText("La bonne réponse"), null, "the answer is not revealed after one miss");
  assert.deepEqual(stored("miss").review, [0]);

  await tap("Buen día");
  assert.match(document.body.textContent ?? "", /Trouvé !/);
  assert.equal(option("Buen día").getAttribute("data-state"), "correct");
  assert.equal(stored("miss").helped, 1, "found after a hint counts as helped");
  assert.equal(stored("miss").firstTry, 0);
  cleanup();
});

test("a second miss reveals the answer and a manual Continue moves on", async () => {
  await mount("reveal");
  await tap("Chau");
  await tap("Gracias");
  assert.match(document.body.textContent ?? "", /La bonne réponse/);
  assert.equal(option("Buen día").getAttribute("data-state"), "correct");
  now += 1000;
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Continuer/ })); });
  assert.match(document.body.textContent ?? "", /la place/);
  cleanup();
});

test("first-try answers by keyboard, the review round, then the summary and onComplete", async () => {
  let done = 0;
  await mount("keys", () => { done += 1; });
  // Round 1: miss once so it comes back in review, then answer.
  await tap("Gracias");
  await tap("Buen día");
  now += 1000;
  await act(async () => { fireEvent.keyDown(window, { key: "Enter" }); });
  // Round 2 by keyboard: the digit of the correct card.
  const cards = screen.getAllByRole("button").filter(b => b.closest(".yt-options"));
  const digit = cards.findIndex(b => b.textContent?.includes("la plaza")) + 1;
  now += 1000;
  await act(async () => { fireEvent.keyDown(window, { key: String(digit) }); });
  assert.match(document.body.textContent ?? "", /Bien joué !/);
  assert.equal(stored("keys").firstTry, 1);
  now += 1000;
  await act(async () => { fireEvent.keyDown(window, { key: "Enter" }); });
  // Review of round 1.
  assert.match(document.body.textContent ?? "", /Révision/);
  await tap("Buen día");
  now += 1000;
  await act(async () => { fireEvent.keyDown(window, { key: "Enter" }); });
  await settle();
  assert.match(document.body.textContent ?? "", /Partie terminée/);
  assert.match(document.body.textContent ?? "", /1 \/ 2 du premier coup · 1 avec un indice/);
  assert.equal(done, 1, "onComplete fires once");
  cleanup();
});
