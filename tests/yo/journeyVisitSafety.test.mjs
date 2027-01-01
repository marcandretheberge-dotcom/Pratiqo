import { localJourneyOrigin } from "./journeyVisitFixture.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";

const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || (engine === chromium
  ? process.env.YO_CHROME || (!existsSync(engine.executablePath()) && existsSync(chrome) ? chrome : undefined)
  : undefined);
let origin;
const meta = "pratiqo.voyage-visit.v1";
const alice = "a".repeat(64), bob = "b".repeat(64);
const empty = { week: 1, muted: true, log: {}, seals: {}, tests: {}, cards: {} };
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const write = (page, key, db) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, db]);
const next = page => page.locator('.rail [aria-current="step"]').getAttribute("data-act");

async function open(t, browser, city) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    locale: "fr-CA", reducedMotion: "reduce", serviceWorkers: "block",
  });
  const errors = [], requests = [];
  context.setDefaultTimeout(8000);
  context.on("page", p => p.on("pageerror", e => errors.push(e.message)));
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });

  const destination = city === "bologne" ? "it" : "uy";
  const url = origin + "/voyages/" + city + "/index.html";
  const bare = "yopratiqo.public." + city + ".1";
  const learner = scope => "learner:" + scope + ":" + bare;
  const server = { consentRequired: false };
  await context.route("**/*", async route => {
    const req = route.request(), target = new URL(req.url());
    if (req.url() === origin + "/api/yo/travel/progress") {
      const body = req.postDataJSON();
      const owner = (await context.cookies(origin)).find(c => c.name === "sb-test-auth-token.0")?.value;
      const expected = owner === "alice" ? alice : owner === "bob" ? bob : null;
      if (!expected || body.scope !== expected || Object.keys(body).sort().join() !== "destination,progress,scope" ||
          (body.progress && !Object.values(body.progress).flat(Infinity).every(Number.isSafeInteger))) {
        errors.push("Unexpected progress request");
        return route.fulfill({ status: 403 });
      }
      return route.fulfill({ json: body });
    }
    if (target.origin === origin && target.pathname === "/api/yo/travel/reviews") {
      // WebKit can omit Cookie from the intercepted request's headers.
      const cookies = await context.cookies(origin);
      const owner = cookies.find(c => c.name === "sb-test-auth-token.0")?.value;
      if (!["alice", "bob"].includes(owner) || target.search || req.method() !== "POST") {
        errors.push("Unexpected review request");
        return route.fulfill({ status: 401 });
      }
      if (server.offline) return route.fulfill({ status: 503 });
      const scope = server.scope || (owner === "alice" ? alice : bob);
      const body = req.postDataJSON();
      requests.push(body);
      if (body.changes && server.onCheck) await server.onCheck();
      if (body.scope && body.scope !== scope) return route.fulfill({ status: 409 });
      const { consentRequired } = server;
      return route.fulfill({
        status: consentRequired ? 428 : 200,
        json: { scope, destination: body.destination, cards: [], consentRequired },
      });
    }
    if (target.origin === origin && req.method() === "GET" &&
        (target.pathname.startsWith("/voyages/") || target.pathname === "/companion/travel/departures/player.js")) {
      const file = fileURLToPath(new URL("../../public" + target.pathname, import.meta.url));
      if (existsSync(file)) return route.fulfill({ path: file });
    }
    if (req.method() !== "GET" || ["xhr", "fetch"].includes(req.resourceType())) errors.push(req.url());
    return route.abort();
  });
  await context.addInitScript(({ city, origin }) => {
    if (location.origin === origin) localStorage.setItem("yo:departure:v1:" + city, "seen");
  }, { city, origin });
  const page = await context.newPage();
  const login = async owner => {
    await context.addCookies([{ url: origin, name: "sb-test-auth-token.0", value: owner }]);
    await page.reload();
  };
  const guest = async (done = true) => {
    await page.goto(url);
    await page.locator("#visit-notice-ok").tap();
    await page.locator(".trip-map").waitFor();
    const { id } = await read(page, meta);
    const key = "visit:" + id + ":" + bare;
    const length = await page.evaluate(() => window.weekData.sessions[0].length);
    const i = done ? length : length - 1;
    const log = { "1-0": { i, done, notes: {}, text: {}, missed: [], help: {} } };
    await write(page, key, { ...empty, log });
    await page.reload();
    assert.equal(await next(page), done ? "start:1" : "start:0");
    assert.deepEqual(requests, []);
    return key;
  };
  return { context, page, bare, learner, server, login, guest, requests, destination, url };
}

test("guest visit safety in a shared browser", async t => {
  origin = await localJourneyOrigin(t);
  const browser = await engine.launch({ executablePath });
  t.after(() => browser.close());
  for (const city of ["bologne", "montevideo"]) {
    await t.test(city + " expires in an open tab and never resumes a bare save", async t => {
      const { page, bare, guest, requests } = await open(t, browser, city);
      await page.clock.install();
      const key = await guest();
      const old = await read(page, meta);
      const legacy = await read(page, key);
      await write(page, bare, legacy);
      await page.clock.fastForward(119 * 60 * 1000);
      assert.equal(await next(page), "start:1");
      await page.clock.fastForward(2 * 60 * 1000);
      await page.locator("#visit-again").waitFor();
      assert.equal(await read(page, key), null);
      await page.locator("#visit-again").tap();
      await page.locator("#visit-notice-ok").tap();
      assert.notEqual((await read(page, meta)).id, old.id);
      assert.equal(await next(page), "start:0");
      assert.deepEqual(await read(page, bare), legacy);
      assert.deepEqual(requests, []);
    });

    await t.test(city + " reserves the visit for the first verified account even before consent", async t => {
      const { page, guest, learner, server, login, requests, destination } = await open(t, browser, city);
      await guest();
      server.consentRequired = true;
      await login("alice");
      assert.equal(await next(page), "start:0");
      assert.equal(await page.locator("#visit-accept").count(), 0);
      assert.equal((await read(page, meta)).owner, alice);
      assert.deepEqual(requests, [{ destination }]);
      server.consentRequired = false;
      await login("bob");
      assert.equal(await next(page), "start:0");
      assert.equal(await page.locator("#visit-accept").count(), 0);
      assert.ok(!(await read(page, learner(bob)))?.log["1-0"]);
      assert.ok(!(await read(page, learner(alice)))?.log["1-0"]);
      assert.deepEqual(requests, [{ destination }, { destination }]);
    });

    for (const change of ["account switch", "withdrawn consent", "new account save", "new guest save"]) {
      await t.test(city + " rejects a pending import after " + change, async t => {
        const { page, guest, learner, server, login, requests, destination } = await open(t, browser, city);
        const key = await guest();
        await login("alice");
        await page.locator("#visit-accept").waitFor();
        const visit = await read(page, key);
        assert.equal(await read(page, learner(alice)), null);
        if (change === "account switch") {
          // The browser still has the same cookie, but the server rejects its old scope.
          server.scope = bob;
        } else if (change === "withdrawn consent") {
          server.consentRequired = true;
        } else {
          // Change a valid save after the click, while the scope check is in flight.
          server.onCheck = () => change === "new account save"
            ? write(page, learner(alice), empty) : write(page, key, { ...visit, muted: false });
        }
        await page.locator("#visit-accept").tap();
        await page.locator("#visit-status a").waitFor();
        assert.match(await page.locator("#visit-status").innerText(), /\S/);
        assert.deepEqual(requests, [{ destination }, { destination, scope: alice, changes: [] }]);
        assert.deepEqual(await read(page, learner(alice)), change === "new account save" ? empty : null);
        assert.equal(await read(page, learner(bob)), null);
        assert.deepEqual(await read(page, key), change === "new guest save" ? { ...visit, muted: false } : visit);
      });
    }

    await t.test(city + " remembers Plus tard in another tab", async t => {
      const { page, guest, context, url } = await open(t, browser, city);
      await guest(false);
      await page.locator('.primary[data-act="start:0"]').tap();
      const words = city === "bologne" ? ["Ciao!", "Come", "ti", "chiami?"]
        : ["Estoy en", "la Plaza Independencia,", "en la puerta", "del Palacio Salvo."];
      for (const name of words) await page.locator(".bank").getByRole("button", { name, exact: true }).tap();
      await page.locator('[data-act="check"]').tap();
      await page.locator('[data-act="accept"]').tap();
      await page.locator("#visit-later").waitFor();
      const other = await context.newPage();
      await other.goto(url);
      assert.equal(await next(other), "start:1");
      await other.locator("#visit-later").waitFor();
      await page.locator("#visit-later").tap();
      await other.locator("#visit-later").waitFor({ state: "hidden" });
      await other.reload();
      assert.equal(await next(other), "start:1");
      assert.ok(!await other.locator("#visit-later").isVisible());
      assert.equal((await read(other, meta)).offer, "done");
    });

    await t.test(city + " retains both saves if storage fills up and safely retries", async t => {
      const { page, guest, login, learner } = await open(t, browser, city);
      const key = await guest();
      const original = await read(page, key);
      await login("alice");
      await page.locator("#visit-accept").waitFor();
      await page.evaluate(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, value) {
          if (k.startsWith("learner:")) {
            Storage.prototype.setItem = set;
            throw new DOMException("No space", "QuotaExceededError");
          }
          return set.call(this, k, value);
        };
      });
      await page.locator("#visit-accept").tap();
      await page.locator("#visit-status a").waitFor();
      assert.equal(await read(page, learner(alice)), null);
      assert.deepEqual(await read(page, key), original);
      await page.locator("#visit-accept").tap();
      assert.equal(await next(page), "start:1");
      assert.equal(await read(page, key), null);
      assert.equal((await read(page, learner(alice))).log["1-0"].done, true);
    });

    await t.test(city + " does not reopen an anonymous save after a failed login or retain temporary work", async t => {
      const { page, guest, login, context, server, bare, learner } = await open(t, browser, city);
      await page.clock.install();
      const old = await guest();
      server.offline = true;
      await login("alice");
      await page.locator("#guest-session").tap();
      assert.equal(await next(page), "start:0");
      await page.clock.fastForward(121 * 60 * 1000);
      await page.locator("#visit-again").waitFor();
      assert.equal(await read(page, bare), null);
      assert.equal(await read(page, learner(alice)), null);
      await context.clearCookies({ name: "sb-test-auth-token.0" });
      await page.reload();
      assert.equal(await next(page), "start:0");
      assert.equal(await read(page, old), null);
    });

    await t.test(city + " uses temporary storage when cookie access is denied", async t => {
      const { page, bare, requests, url } = await open(t, browser, city);
      await page.addInitScript(() => {
        Object.defineProperty(document, "cookie", {
          configurable: true,
          get() { throw new DOMException("Cookies blocked", "SecurityError"); },
        });
      });
      await page.goto(url);
      assert.equal(await next(page), "start:0");
      assert.match(await page.locator(".visit-strip").innerText(), /temporaire/);
      assert.equal(await read(page, bare), null);
      assert.deepEqual(requests, []);
    });

    await t.test(city + " signs in in another tab then signs out before any successful verification", async t => {
      const { page, context, guest } = await open(t, browser, city);
      const old = await guest();
      await context.addCookies([{ url: origin, name: "sb-test-auth-token.0", value: "alice" }]);
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.locator("#visit-again").waitFor();
      await context.clearCookies({ name: "sb-test-auth-token.0" });
      await page.reload();
      assert.equal(await next(page), "start:0");
      assert.equal(await read(page, old), null);
    });
  }
});

test("one active visit across two cities", async t => {
  origin = await localJourneyOrigin(t);
  const browser = await engine.launch({ executablePath });
  t.after(() => browser.close());
  for (const accept of [true, false]) {
    await t.test(accept ? "a separate decision per city" : "declining closes both cities", async t => {
      const { page, guest, login, learner, url, requests, server } = await open(t, browser, "bologne");
      const first = await guest();
      const second = first.replace("bologne", "montevideo");
      const other = url.replace("bologne", "montevideo");
      await page.evaluate(() => localStorage.setItem("yo:departure:v1:montevideo", "seen"));
      await page.goto(other);
      assert.equal(await next(page), "start:0");
      const length = await page.evaluate(() => window.weekData.sessions[0].length);
      const row = { i: length, done: true, notes: {}, text: {}, help: {}, missed: [] };
      await write(page, second, { ...empty, log: { "1-0": row } });
      await page.goto(url);
      server.consentRequired = true;
      await login("alice");
      assert.equal(await next(page), "start:0");
      assert.equal(await page.locator("#visit-accept").count(), 0);
      server.consentRequired = false;
      await page.reload();
      await page.locator(accept ? "#visit-accept" : "#visit-decline").tap();
      assert.equal(await next(page), accept ? "start:1" : "start:0");
      assert.equal(await read(page, first), null);
      const account2 = learner(alice).replace("bologne", "montevideo");
      assert.equal(await read(page, account2), null);
      assert.equal(!!(await read(page, second)), accept);
      await page.goto(other);
      if (accept) await page.locator("#visit-accept").tap();
      assert.equal(await next(page), accept ? "start:1" : "start:0");
      assert.equal(await read(page, second), null);
      assert.equal(!!(await read(page, account2))?.log["1-0"]?.done, accept);
      assert.equal(!!(await read(page, learner(alice)))?.log["1-0"]?.done, accept);
      await page.goto(url);
      assert.equal(await next(page), accept ? "start:1" : "start:0");
      assert.equal(await page.locator("#visit-accept").count(), 0);
      assert.ok(requests.some(req => req.destination === "uy"));
      assert.ok(requests.every(req => !req.changes || req.changes.length === 0));
    });
  }
});
