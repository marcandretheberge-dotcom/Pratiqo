/**
 * Trip map is a display component: 15 numbered stops, four visible states,
 * Yoppo on the last visited place, and no motion when the device asks for less.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TripMap, type TripMapStop } from "@/components/yo/trips/TripMap";
import { TRIP_MAP_DEMO_STOPS } from "@/components/yo/trips/TripMapDemo";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { JSDOM } = require("jsdom");
const css = readFileSync("components/yo/trips/tripMap.css", "utf8");
const source = readFileSync("components/yo/trips/TripMap.tsx", "utf8");

const map = { src: "/images/yo/montevideo/carte-illustree.webp", alt: "Carte de démonstration" };
const htmlOf = (stops: readonly TripMapStop[], yoppoId: string | null = "demo-04") =>
  renderToStaticMarkup(createElement(TripMap, { map, stops, yoppo: { stopId: yoppoId }, onSelect() {}, locale: "fr" }));

test("the demonstration page stays out of the index", () => {
  const page = readFileSync("app/yo/review/trip-map/page.tsx", "utf8");
  assert.match(page, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
});

test("the map draws fifteen numbered levels, a path, three cities and two bus rides", () => {
  assert.equal(TRIP_MAP_DEMO_STOPS.length, 15);
  const html = htmlOf(TRIP_MAP_DEMO_STOPS);
  const page = new JSDOM(html).window.document;
  const buttons = [...page.querySelectorAll("button[data-trip-map-stop]")];
  assert.equal(buttons.length, 15);
  assert.deepEqual(buttons.map(button => button.querySelector(".trip-map-level")?.textContent),
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15"]);
  assert.equal(page.querySelectorAll("[data-trip-map-leg]").length, 14);
  assert.equal(page.querySelectorAll('[data-trip-map-leg="bus"]').length, 2);
  assert.equal(page.querySelectorAll("[data-trip-map-city]").length, 3);
  assert.equal(page.querySelector("[data-trip-map-yoppo]") != null, true);
  assert.match(html, /Yoppo est à Théâtre des Quais/);
  assert.doesNotMatch(source, /travelPoints|TICKET_POINTS|stripe|checkout|onPay/i);
});

test("each of the four states is named, icon-marked, and not colour-only", () => {
  const html = htmlOf(TRIP_MAP_DEMO_STOPS);
  const page = new JSDOM(html).window.document;
  for (const state of ["done", "open", "purchasable", "locked"] as const) {
    const stop = page.querySelector(`button[data-state="${state}"]`);
    assert.ok(stop, `${state} stop is rendered`);
    assert.match(stop.getAttribute("aria-label") ?? "", new RegExp(state === "done" ? "Fait" : state === "open" ? "Ouvert" : state === "purchasable" ? "Achetable" : "Verrouillé"));
    assert.ok(stop.querySelector(".trip-map-state"), `${state} has a non-colour state mark`);
  }
  assert.match(html, /Fait/);
  assert.match(html, /Ouvert/);
  assert.match(html, /Achetable/);
  assert.match(html, /Verrouillé/);
  assert.match(css, /min-width:\s*44px/);
  assert.match(css, /min-height:\s*44px/);
});

test("styles keep the map inside 320 px and honour reduced motion", () => {
  assert.match(css, /max-width:\s*100%/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /@media \(max-width:\s*22\.5rem\)/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /animation:\s*none/);
  assert.match(source, /useMapReducedMotion/);
});

test("tapping a stop only reports its id, and reduced motion skips the ride", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://pratiqo.example/yo/review/trip-map" });
  const media = { matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} };
  Object.defineProperty(dom.window, "matchMedia", { configurable: true, value: () => media });
  const bindings = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement, Event: dom.window.Event, MouseEvent: dom.window.MouseEvent,
    requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 0) as unknown as number,
    cancelAnimationFrame: (id: number) => clearTimeout(id),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(bindings)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const React = require("react") as typeof import("react");
  const { render, cleanup, fireEvent, act } = require("@testing-library/react") as typeof import("@testing-library/react");
  const seen: string[] = [];
  const view = render(React.createElement(TripMap, {
    map, stops: TRIP_MAP_DEMO_STOPS, yoppo: { stopId: "demo-04" }, onSelect: (id: string) => seen.push(id), locale: "fr",
  }));
  fireEvent.click(view.getByRole("button", { name: /Niveau 5, Promenade du soir, Achetable/ }));
  assert.deepEqual(seen, ["demo-05"]);
  assert.equal(view.container.querySelector("[data-trip-map]")?.getAttribute("data-trip-map-motion"), "reduce");
  await act(async () => {
    view.rerender(React.createElement(TripMap, {
      map, stops: TRIP_MAP_DEMO_STOPS, yoppo: { stopId: "demo-05" }, onSelect: (id: string) => seen.push(id), locale: "fr",
    }));
  });
  assert.equal(view.container.querySelector("[data-trip-map-travel]"), null);
  const yoppo = view.container.querySelector("[data-trip-map-yoppo]") as HTMLElement;
  assert.equal(yoppo.style.left, "84%");
  assert.equal(yoppo.style.top, "27%");
  cleanup();
});
