import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import * as React from "react";

const ROOT = process.cwd();
const lessonSrc = readFileSync(join(ROOT, "app/yo/langues/francais-quebec/module-1/lecon-3/page.tsx"), "utf8");
const require = createRequire(join(ROOT, "package.json"));
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<html><body></body></html>", { url: "https://example.test/" });
for (const [key, value] of Object.entries({ React, window: dom.window, document: dom.window.document,
  navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true })) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}
require.extensions[".css"] = () => {};
const { render, fireEvent, cleanup } = require("@testing-library/react");
const { YoFixedFlashcardDeck } = require("./components/yo/YoInteractiveLessonPrimitives");
const { YoLessonDraftProvider } = require("./components/yo/YoLessonDraftProvider");
const deck = React.createElement(YoFixedFlashcardDeck, {
  draftKey: "flashcards", cards: [{ id: "a", front: "Bonjour", back: "Hello" }, { id: "b", front: "Merci", back: "Thanks" }],
  flipLabel: "Retourner", previousLabel: "Précédent", nextLabel: "Suivant",
});
const view = render(React.createElement(YoLessonDraftProvider, null, deck));
assert.equal(view.getByRole("button", { name: "Précédent" }).disabled, true);
fireEvent.click(view.getByRole("button", { name: /Bonjour/ }));
view.getByText("Hello");
fireEvent.click(view.getByRole("button", { name: "Suivant" }));
view.getByText("2/2"); view.getByText("Merci");
assert.equal(view.getByRole("button", { name: "Suivant" }).disabled, true);
assert.equal(view.getAllByRole("button").length, 3);
view.rerender(React.createElement(YoLessonDraftProvider, null, null));
view.rerender(React.createElement(YoLessonDraftProvider, null, deck));
view.getByText("2/2");
cleanup();
assert.equal(dom.window.localStorage.length, 0);
dom.window.close();

for (const required of [
  "Excuse-moi, j’aurais une petite question.",
  "Aurais-tu deux minutes?",
  "Vite de même…",
  "T’es-tu disponible?",
  "Parfait, merci!",
]) {
  assert.ok(lessonSrc.includes(required), `missing flashcard: ${required}`);
}

assert.match(lessonSrc, /<YoFixedFlashcardDeck/);

console.log("[yo:fixed-flashcard-deck] assertions passed");
