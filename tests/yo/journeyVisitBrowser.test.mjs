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
const draft = "PRIVATE_GUEST_DRAFT_731";
const alice = "a".repeat(64), bob = "b".repeat(64);
const day = 86400000;

async function visit(t, browser, city) {
  const viewport = city === "bologne" ? { width: 320, height: 568 } : { width: 390, height: 844 };
  const page = await browser.newPage({
    viewport, isMobile: true, hasTouch: true, reducedMotion: "reduce", locale: "fr-CA", serviceWorkers: "block",
  });
  const path = "/voyages/" + city + "/index.html";
  const destination = city === "bologne" ? "it" : "uy";
  const storage = "yopratiqo.public." + city + ".1";
  const errors = [], requests = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", e => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
    for (const { body, scope } of requests) {
      // The review endpoint never receives guest cards, even after importing a visit.
      assert.deepEqual(body, body.changes ? { destination, scope, changes: [] } : { destination });
    }
  });

  // Serve real readers from disk. Only the sign-in page and its verified
  // review identity are simulated. No request is passed through to the network.
  await page.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if ((req.url() + req.postData()).includes(draft)) errors.push("Private guest text sent");
    if (req.url() === origin + "/api/yo/travel/progress") {
      const body = req.postDataJSON();
      const owner = (await page.context().cookies(origin)).find(c => c.name === "sb-test-auth-token.0")?.value;
      const expected = owner === "alice" ? alice : owner === "bob" ? bob : null;
      if (!expected || body.scope !== expected || Object.keys(body).sort().join() !== "destination,progress,scope" ||
          (body.progress && !Object.values(body.progress).flat(Infinity).every(Number.isSafeInteger))) {
        errors.push("Unexpected progress request");
        return route.fulfill({ status: 403 });
      }
      return route.fulfill({ json: body });
    }
    if (url.origin === origin && url.pathname === "/api/yo/travel/reviews") {
      // WebKit can omit the Cookie header on intercepted requests.
      const cookies = await page.context().cookies(origin);
      const owner = cookies.find(c => c.name === "sb-test-auth-token.0")?.value;
      if (!["alice", "bob"].includes(owner) || url.search || req.method() !== "POST") {
        errors.push("Unexpected review request");
        return route.fulfill({ status: 401 });
      }
      const scope = owner === "alice" ? alice : bob;
      requests.push({ body: req.postDataJSON(), scope });
      return route.fulfill({ json: { scope, destination, cards: [] } });
    }
    if (url.origin === origin && url.pathname === "/connexion") {
      return route.fulfill({ contentType: "text/html", body: "<title>Connexion</title>" });
    }
    if (url.origin === origin && req.method() === "GET" &&
        (url.pathname.startsWith("/voyages/") || url.pathname === "/companion/travel/departures/player.js")) {
      const file = fileURLToPath(new URL("../../public" + url.pathname, import.meta.url));
      if (existsSync(file)) return route.fulfill({ path: file });
    }
    if (req.method() !== "GET" || ["xhr", "fetch"].includes(req.resourceType())) errors.push(req.url());
    return route.abort();
  });
  await page.addInitScript(city => localStorage.setItem("yo:departure:v1:" + city, "seen"), city);
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const account = (scope = alice) => read("learner:" + scope + ":" + storage);
  const tap = selector => page.locator(selector).first().tap();
  const act = cmd => page.locator('button[data-act="' + cmd + '"]').first().evaluate(button => button.click());
  const challenge = async () => {
    await act("book");
    await act("vocabulary");
    await act("practice:challenge");
    return page.locator(".practice-results dd").allInnerTexts();
  };
  const cookie = name => page.context().addCookies([{ url: origin, name: "sb-test-auth-token.0", value: name }]);
  const signIn = async () => {
    assert.deepEqual(requests, []);
    await tap("#visit-signin");
    await page.waitForURL(origin + "/connexion?next=" + encodeURIComponent(path));
    await cookie("alice");
    await page.goto(origin + new URL(page.url()).searchParams.get("next"));
    await page.locator("#visit-accept").waitFor();
    assert.equal(page.url(), origin + path);
    assert.equal(requests[0]?.scope, alice);
    assert.equal(await account(), null);
    const question = await page.locator("body").innerText();
    assert.ok(!question.includes(draft));
    assert.doesNotMatch(question, /\d+ \/ 6/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };

  await page.goto(origin + path);
  await tap("#visit-notice-ok");
  await page.locator(".trip-map").waitFor();
  const id = (await read(meta)).id;
  assert.ok(id);
  const key = "visit:" + id + ":" + storage;
  // Resume on the last question, with a completed lesson and a private draft.
  await page.evaluate(({ key, draft }) => {
    const i = window.weekData.sessions[0].length;
    const [word, fr] = window.yoPracticeData.topics[0].pairs[0];
    localStorage.setItem(key, JSON.stringify({
      week: 1, muted: true, seals: {}, tests: {},
      cards: { [word]: { fr, box: 1, due: Date.now() + 100000 } },
      log: { "1-0": { i, done: true, notes: { [i - 1]: draft }, text: { 1: draft }, missed: [], help: {} } },
      practice: { v: 1, sets: [0], rounds: [{ answers: [true, true, false, true, false] }] },
    }));
  }, { key, draft });
  await page.reload();
  await page.locator(".trip-map").waitFor();
  return { page, read, key, id, account, tap, act, challenge, cookie, signIn };
}

test("public journey visit on a shared phone", async t => {
  origin = await localJourneyOrigin(t);
  const browser = await engine.launch({ executablePath });
  t.after(() => browser.close());
  for (const city of ["bologne", "montevideo"]) {
    await t.test(city + " adds scores only with consent and retains the original J7, J14 and J30 schedule", async t => {
      const { page, key, read, account, tap, act, challenge, cookie, signIn } = await visit(t, browser, city);
      assert.equal((await challenge())[0], "En cours");
      await act("practice:start");
      await tap('button[data-act="practice:pick0"]');
      await act("practice:next");
      const { practice } = await read(key);
      const { answers, at } = practice.rounds[0];
      assert.equal(answers.length, 6);
      assert.ok(at);
      const score = answers.filter(Boolean).length + " / 6";
      assert.equal(await page.locator(".practice-results dd").first().innerText(), score);
      await act("home");
      await signIn();
      await tap("#visit-accept");
      await page.locator(".trip-map").waitFor();
      assert.equal(await read(key), null);
      const saved = await account();
      assert.deepEqual(saved.practice, practice);
      assert.equal(saved.log["1-0"].done, true);
      assert.ok(!JSON.stringify(saved).includes(draft));
      assert.deepEqual(saved.cards, {});
      assert.deepEqual((await challenge()).slice(0, 2), [score, "À venir"]);

      // Complete the actual two-item challenges on their due days. A new
      // page load each time must restore earlier choices and dates exactly.
      const scores = [score];
      let last = practice;
      for (const offset of [7, 14, 30]) {
        const when = at + offset * day;
        await page.clock.setFixedTime(new Date(when));
        await page.reload();
        const rows = await challenge();
        assert.deepEqual(rows.slice(0, scores.length), scores);
        assert.equal(rows[scores.length], "Disponible");
        assert.deepEqual((await account()).practice, last);
        await act("practice:start");
        for (const option of [0, 1]) {
          await act("practice:pick" + option);
          await act("practice:next");
        }
        const updated = (await account()).practice;
        assert.deepEqual(updated.rounds.slice(0, -1), last.rounds);
        const latest = updated.rounds.at(-1);
        assert.equal(latest.at, when);
        assert.equal(latest.answers.length, 2);
        scores.push(latest.answers.filter(Boolean).length + " / 2");
        last = updated;
        assert.deepEqual((await page.locator(".practice-results dd").allInnerTexts()).slice(0, scores.length), scores);
      }
      await page.reload();
      assert.deepEqual(await challenge(), scores);
      assert.deepEqual((await account()).practice, last);

      await cookie("bob");
      await page.reload();
      await page.locator(".trip-map").waitFor();
      assert.equal(await page.locator("#visit-accept").count(), 0);
      assert.ok(!(await account(bob))?.practice);
      assert.ok(!(await account(bob))?.log["1-0"]);
    });

    await t.test(city + " declines the visit without copying or prompting again", async t => {
      const { page, tap, account, signIn, read, key } = await visit(t, browser, city);
      await signIn();
      await tap("#visit-decline");
      await page.locator(".trip-map").waitFor();
      assert.equal(await read(key), null);
      await page.reload();
      await page.locator(".trip-map").waitFor();
      assert.equal(await page.locator("#visit-accept").count(), 0);
      assert.ok(!(await account())?.log["1-0"]);
      assert.ok(!(await account())?.practice);
    });

    await t.test(city + " ends a visit before handing over the phone", async t => {
      const { page, read, id, key, tap } = await visit(t, browser, city);
      await tap("#visit-end");
      await tap("#visit-confirm-end");
      await page.locator("#visit-again").waitFor();
      assert.equal(await read(key), null);
      await tap("#visit-again");
      await page.locator("#visit-notice-ok").waitFor();
      assert.notEqual((await read(meta)).id, id);
    });
  }
});
