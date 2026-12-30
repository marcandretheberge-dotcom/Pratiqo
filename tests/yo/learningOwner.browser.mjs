// Several people, one device, on the real pages. Needs a build made with
// NEXT_PUBLIC_SUPABASE_URL=https://project.supabase.invalid (no real account is ever contacted).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { devices, webkit, chromium } from "playwright";

const port = 55641, base = "http://127.0.0.1:" + port, url = "https://project.supabase.invalid";
const server = spawn(process.execPath, [createRequire(import.meta.url).resolve("next/dist/bin/next"), "start", "-p", String(port), "-H", "127.0.0.1"],
  { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-only" }, stdio: "ignore" });
const ANA = "aaaaaaaa-0000-4000-8000-000000000001", BEN = "bbbbbbbb-0000-4000-8000-000000000002";
const german = "/yo/langues/allemand/parcours/u01", notebook = "/yo/langues/espagnol/cours/uruguay/carnet-audio", course = "/yo/langues/italien/parcours?vue=classique&lang=fr";
const bookmark = "yo:montevideo:audio-notebook:v1", answer = "Ich heiße Ana und wohne in der Goethestraße 12.";
const b64 = v => Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id, expired) {
  const exp = Math.floor(Date.now() / 1000) + (expired ? -7200 : 3600), user = { id, aud: "authenticated", email: id.slice(0, 3) + "@example.invalid", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" };
  return "base64-" + b64({ access_token: [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: id, exp, role: "authenticated" }), "c2ln"].join("."), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "test-only", user });
}

/** One device: a browser context, and what a person can do or see on it. */
async function device(context) {
  await context.route("**/*", r => r.request().url().startsWith(base + "/") ? r.continue() : r.abort());
  const errors = [];
  const tab = async () => {
    const page = await context.newPage(); page.setDefaultTimeout(9000);
    // Safari reports requests cut off by leaving a page this way; they are not page errors.
    page.on("pageerror", e => { if (!/due to access control checks/.test(e.message)) errors.push(e.message); });
    page.on("console", m => { if (m.type() === "error" && /hydrat|did not match|Minified React/i.test(m.text())) errors.push(m.text()); });
    return page;
  };
  const page = await tab();
  const question = (p = page) => p.locator("#learner-question, #learnerQuestion");
  const reply = async (label, p = page) => { await question(p).waitFor(); await p.getByRole("button", { name: label, exact: true }).click(); await question(p).waitFor({ state: "detached" }).catch(() => question(p).waitFor({ state: "hidden" })); };
  return { context, page, tab, errors, question, reply,
    /** Signs in, or out with no id. Other cookies stay, as they do in real life. */
    async signIn(id, expired) {
      await context.clearCookies({ name: "sb-project-auth-token" });
      if (id) await context.addCookies([{ name: "sb-project-auth-token", value: session(id, expired), url: base, expires: Math.floor(Date.now() / 1000) + 86400 }]);
    },
    async travel(p = page) { await p.goto(base + notebook + "?lang=fr"); await p.locator("h1").first().waitFor(); },
    async begin(p = page) { await p.locator("main button").filter({ hasText: /./ }).last().click(); await p.waitForFunction(k => localStorage.getItem(k), bookmark); },
    place: (p = page) => p.evaluate(k => localStorage.getItem(k), bookmark),
    opened: (p = page) => p.evaluate(() => Object.entries(localStorage).filter(([k]) => /^(yo|yopratiqo)[.:]/.test(k)).map(([, v]) => v).join(" ")),
    // Reads what the person sees in the lesson, not only what is stored.
    async write(p = page) {
      await p.goto(base + german + "?lang=fr");
      await p.locator("button", { hasText: "À toi de créer" }).waitFor();
      // Skip the intro film if it opens, and ignore the cookie banner: neither matters here.
      await p.evaluate(async () => {
        for (let quiet = 0; quiet < 8; quiet++) {
          const film = document.querySelector(".yo-film-skip");
          if (film) { film.click(); quiet = 0; }
          await new Promise(r => setTimeout(r, 60));
        }
        [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "À toi de créer").click();
      });
      await p.locator("#german-draft").waitFor();
      return p.locator("#german-draft").inputValue();
    },
    async voyage(city, p = page) {
      await p.goto(base + "/voyages/" + city + "/index.html?lang=fr"); await p.locator("#app nav, #app header").first().waitFor();
    },
    /** Does the first step of the first day. */
    async walk(p = page) {
      await p.evaluate(() => { document.querySelector("yo-departure")?.shadowRoot?.querySelector("header button")?.click(); document.querySelector('[data-act="start:0"]').click(); });
      await p.waitForFunction(() => Object.keys(localStorage).some(k => /^yopratiqo\.public\./.test(k)));
    },
    walked: (city, p = page) => p.evaluate(c => localStorage.getItem("yopratiqo.public." + c + ".1"), city),
    /** Leaves a name in the voyage's first message, to tell people apart. */
    sign: (city, name, p = page) => p.evaluate(([k, name]) => { const save = JSON.parse(localStorage.getItem(k)); save.log["1-0"].text[0] = name; localStorage.setItem(k, JSON.stringify(save)); }, ["yopratiqo.public." + city + ".1", name]),
    /** As if nobody had touched the device for this long. */
    leave: (minutes, p = page) => p.evaluate(ms => { const k = "pratiqo.learning-guest.v1", note = JSON.parse(localStorage.getItem(k)); note.at = Date.now() - ms; localStorage.setItem(k, JSON.stringify(note)); }, minutes * 60000),
  };
}
const phone = { ...devices["iPhone 14"], serviceWorkers: "block" };
const YES = "Ajouter ma progression", NO = "Continuer sans importer";

async function twoPeople(engine, name, app) {
  const browser = await engine.launch(), context = await browser.newContext(phone);
  // The app shows these same pages in its own browser window.
  if (app) await context.addInitScript(() => { window.ReactNativeWebView = { postMessage() {} }; window.__PRATIQO_NATIVE_APP__ = true; window.__PRATIQO_NATIVE_PLATFORM__ = "ios"; });
  const d = await device(context), { page } = d;
  try {
    // 1. A visitor starts Montevideo, then signs in: asked first, and only a yes adds it.
    await d.travel(); await d.begin();
    const visited = await d.place(), title = await page.locator("h1").first().innerText();
    await d.signIn(ANA); await d.travel();
    await d.question().waitFor();
    assert.equal(await d.place(), null, "nothing is added before the answer");
    await page.screenshot({ path: ".next/learning-question-" + name + ".png" });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.reload(); await d.question().waitFor(); assert.equal(await d.place(), null, "reloading is not an answer");
    await d.reply(YES);
    await page.waitForFunction(([k, v]) => localStorage.getItem(k) === v, [bookmark, visited]);
    await page.locator("h1", { hasText: title }).waitFor();

    // 2. Ana writes, then signs out while the lesson is still open.
    await d.write(); await page.locator("#german-draft").fill(answer);
    await page.waitForFunction(a => Object.values(localStorage).includes(a), answer);
    await d.signIn(null);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.waitForFunction(() => document.querySelector("#german-draft")?.value !== undefined ? document.querySelector("#german-draft").value === "" : true);
    assert.ok(!(await page.locator("body").innerHTML()).includes("Goethestraße"), "signed out: her words leave the screen");
    assert.equal(await d.write(), "", "signed out: nothing to read");
    assert.equal(await d.place(), null);

    // 3. Ben signs in on the same phone. Nobody left anything as a visitor: no question.
    await d.signIn(BEN);
    assert.equal(await d.write(), "", "Ben doesn't see Ana's answer");
    assert.equal(await d.question().count(), 0);
    assert.ok(!(await d.opened()).includes("Goethestraße"));
    await d.travel(); assert.equal(await d.place(), null, "Ben starts Montevideo from the beginning");
    await d.write(); await page.locator("#german-draft").fill("Ich bin Ben.");
    await page.waitForFunction(() => Object.values(localStorage).includes("Ich bin Ben."));

    // 4. Ana comes back with an expired sign-in that cannot be refreshed: still hers.
    await d.signIn(ANA, true);
    assert.equal(await d.write(), answer, "Ana finds her answer again");
    await d.travel(); assert.equal(await d.place(), visited);
    await page.waitForTimeout(600);
    assert.equal(await d.place(), visited, "a failed refresh is not a sign-out");

    // 5. Two tabs: the account changes in one, the other one closes the lesson.
    await d.signIn(ANA); await d.write();
    const other = await d.tab(), quiet = await d.tab();
    // Two open lessons must not keep waking each other.
    await d.write(quiet); await d.write(other);
    await quiet.evaluate(() => { window.heard = 0; addEventListener("storage", () => window.heard++); });
    await page.waitForTimeout(500);
    assert.ok(await quiet.evaluate(() => window.heard) < 5, "open tabs stay quiet"); await quiet.close();
    await d.signIn(BEN); assert.equal(await d.write(other), "Ich bin Ben.");
    await page.waitForFunction(() => !document.documentElement.innerHTML.includes("Goethestraße") && document.querySelector("#german-draft")?.value !== "Ich heiße Ana und wohne in der Goethestraße 12.");
    assert.ok(!(await d.opened(other)).includes("Goethestraße"), "the first tab writes nothing of Ana's into Ben's lessons");
    assert.deepEqual(d.errors, []);
    console.log("PASS " + name + ": question, yes, sign-out, second person, return, expired sign-in, two tabs.");
  } finally { await browser.close(); }
}

async function voyages(engine, name) {
  const browser = await engine.launch();
  try {
    for (const [city, other] of [["bologne", "montevideo"], ["montevideo", "bologne"]]) {
      const d = await device(await browser.newContext(phone)), { page } = d;
      await d.signIn(null); await d.voyage(city); await d.walk(); await d.sign(city, "Lia");
      assert.match(await d.walked(city), /"1-0".*Lia/);
      // The page opened directly, without passing by YoPratiqo first.
      await d.signIn(ANA); await d.voyage(city); await d.question().waitFor();
      if (city === "bologne") await page.screenshot({ path: ".next/learning-voyage-" + name + ".png" });
      assert.equal(await d.walked(city), null); assert.equal(await page.locator("yo-departure").evaluate(e => !!e.shadowRoot), false, "no film over the question");
      // No: this voyage closes for everyone, also once signed out.
      await d.reply(NO); assert.equal(await d.walked(city), null);
      await d.voyage(city); assert.equal(await d.question().count(), 0, "asked once");
      await page.waitForTimeout(150); assert.equal(await d.walked(city), null);
      await d.signIn(null); await d.voyage(city); assert.equal(await d.walked(city), null, "the next person doesn't see Lia's words");
      await d.voyage(other); assert.equal(await d.question().count(), 0);
      // The next person's own voyage is a new question, about their lessons only.
      await d.voyage(city); await d.walk(); await d.sign(city, "Max");
      await d.signIn(BEN); await d.voyage(city); await d.question().waitFor(); assert.equal(await d.walked(city), null);
      await d.reply(YES); await page.waitForFunction(c => localStorage.getItem("yopratiqo.public." + c + ".1")?.includes("Max"), city);
      await page.waitForLoadState(); const bens = await d.walked(city); assert.doesNotMatch(bens, /Lia/);
      // Ana signs in from another tab while Ben's voyage is open here: it closes, and saves nothing for her.
      const tab = await d.tab(); await d.signIn(ANA); await d.voyage(city, tab);
      await page.waitForFunction(c => !document.documentElement.hidden && document.readyState === "complete" && localStorage.getItem("yopratiqo.public." + c + ".1") === null, city);
      await page.waitForLoadState(); await tab.close();
      await d.signIn(BEN); await d.voyage(city); assert.equal(await d.walked(city), bens, "Ben's voyage is intact");
      await d.signIn(null); await d.voyage(city); assert.equal(await d.walked(city), null, "signed out: an empty voyage");
      // The Italian course page and the voyage follow the same person.
      await d.signIn(ANA); await page.goto(base + course); await page.locator("h1").first().waitFor();
      assert.equal(await d.walked(city), null); assert.equal(await d.question().count(), 0);
      assert.deepEqual(d.errors, []); await d.context.close();
    }
    console.log("PASS " + name + ": Bologna and Montevideo voyages, no, yes, direct link, two tabs.");
  } finally { await browser.close(); }
}

async function restart(engine, name) {
  const folder = mkdtempSync(join(tmpdir(), "yo-owner-")), open = () => engine.launchPersistentContext(folder, phone);
  let context = await open();
  try {
    // Ana's lesson, then a visitor's, then the browser is closed.
    let d = await device(context);
    await d.signIn(ANA); await d.write(); await d.page.locator("#german-draft").fill(answer);
    await d.page.waitForFunction(a => Object.values(localStorage).includes(a), answer);
    await d.signIn(null); await d.travel(); await d.begin();
    const visited = await d.place();
    await context.close(); context = await open(); d = await device(context);
    assert.equal(await d.write(), "", "after a restart, still signed out: nothing of Ana's");
    // Whoever opens the browser next starts empty, and is offered nothing of the earlier visit.
    await d.travel(); assert.equal(await d.place(), null, "a new visit");
    for (const id of [ANA, BEN]) { await d.signIn(id); await d.travel(); assert.equal(await d.question().count(), 0); assert.equal(await d.place(), null); }
    await d.signIn(ANA); assert.equal(await d.write(), answer, "Ana's own answer is there");
    await d.signIn(null); await d.travel(); assert.equal(await d.place(), null);
    assert.ok(await d.page.evaluate(v => Object.values(localStorage).includes(v), visited), "kept on the device");

    // A new device, as it was before this protection: written answers of an unknown person.
    await d.page.evaluate(() => { const saves = [["yopratiqo:german-draft:u01:v1", "Von früher."], ["yo:montevideo:audio-notebook:v1", '{"phase":"quiz","stop":3}']]; localStorage.clear(); for (const [k, v] of saves) localStorage.setItem(k, v); });
    for (const id of [null, ANA, null, BEN]) {
      await d.signIn(id); assert.equal(await d.write(), "", "first visit, " + (id ?? "signed out"));
      assert.equal(await d.question().count(), 0); assert.equal(await d.place(), null); assert.ok(!(await d.opened()).includes("Von früher."));
    }
    assert.ok(await d.page.evaluate(() => Object.values(localStorage).includes("Von früher.")), "kept on the device");

    // The question open in two tabs, answered offline.
    await d.signIn(null); await d.travel(); await d.begin();
    await d.signIn(ANA); await d.travel(); await d.question().waitFor();
    const second = await d.tab(); await d.travel(second); await d.question(second).waitFor();
    await context.setOffline(true);
    await d.reply(NO);
    await second.evaluate(() => window.dispatchEvent(new Event("focus")));
    await d.question(second).waitFor({ state: "detached" });
    assert.equal(await d.place(), null, "no stays no, offline too");
    await context.setOffline(false);
    await d.write(); await d.page.locator("#german-draft").fill(answer);
    await d.page.waitForFunction(a => Object.values(localStorage).includes(a), answer);
    await context.close(); context = await open(); d = await device(context);
    await d.travel(); assert.equal(await d.question().count(), 0, "the answer survives a restart"); assert.equal(await d.place(), null);
    assert.equal(await d.write(), answer, "and so does her sign-in");

    // Saying yes on a voyage without a network: kept, and opened once back online.
    await d.signIn(null); await d.voyage("bologne"); await d.walk(); const walked = await d.walked("bologne");
    await d.signIn(BEN); await d.voyage("bologne"); await d.question().waitFor();
    await context.setOffline(true);
    await d.page.getByRole("button", { name: YES, exact: true }).click();
    await d.page.getByText("C’est noté").waitFor();
    await context.setOffline(false);
    await d.page.waitForFunction(() => !document.querySelector(".learner-question"));
    assert.equal(await d.walked("bologne"), walked);
    assert.ok(!(await d.opened()).includes("Goethestraße"));
    // Offline, an open page notices a sign-out and shows nothing of Ben's.
    await d.travel(); await context.setOffline(true); await d.signIn(null);
    await d.page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await d.page.waitForFunction(() => localStorage.getItem("yopratiqo.public.bologne.1") === null);
    assert.deepEqual(d.errors, []);
    console.log("PASS " + name + ": browser restarts, lessons from before, offline answers, two questions open.");
  } finally { await context.close().catch(() => {}); }
}

/** Nobody signs in: one visit ends, and the next person starts empty, on pages left open too. */
async function visits(engine, name) {
  const browser = await engine.launch(), d = await device(await browser.newContext(phone)), { page } = d;
  const mine = "Ich bin Lia und wohne am Marktplatz.", words = p => p.evaluate(() => document.querySelector("#german-draft")?.value ?? "");
  try {
    // A written answer stays through the visit, page after page, and touching the page keeps the visit going.
    await d.write(); await page.locator("#german-draft").fill(mine); await page.waitForFunction(a => Object.values(localStorage).includes(a), mine);
    await d.leave(90); await page.locator("#german-draft").press("End");
    assert.ok(await page.evaluate(() => Date.now() - JSON.parse(localStorage.getItem("pratiqo.learning-guest.v1")).at < 60000), "typing is a sign of life");
    assert.equal(await d.write(), mine);
    // Two hours later, on the page left open: the first touch closes it instead of showing or changing it.
    await d.leave(121); await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.waitForFunction(() => !document.documentElement.innerHTML.includes("Marktplatz") && !(document.querySelector("#german-draft")?.value ?? "").includes("Marktplatz"));
    assert.equal(await d.write(), "", "the next person starts empty"); assert.ok(!(await d.opened()).includes("Marktplatz"));
    assert.ok(await page.evaluate(a => Object.values(localStorage).includes(a), mine), "kept on the device, closed");
    // What they write is theirs, and is the only thing an account is asked about.
    await page.locator("#german-draft").fill("Ich bin Max."); await page.waitForFunction(() => Object.values(localStorage).includes("Ich bin Max."));

    // Two tabs: the visit ends, a new one begins in the second tab, and the first one lets go.
    await d.voyage("montevideo"); await d.walk(); await d.sign("montevideo", "Max");
    const other = await d.tab(); await d.leave(121); await d.voyage("montevideo", other);
    assert.equal(await d.walked("montevideo", other), null, "a new visit in the second tab");
    await page.waitForFunction(() => !document.documentElement.hidden && document.readyState === "complete" && document.querySelector("#app nav")); await page.waitForTimeout(300);
    assert.equal(await d.walked("montevideo", other), null, "the first tab put nothing back"); await other.close();
    // The same on one open voyage: a tap after two hours starts it again from the beginning.
    await d.voyage("montevideo"); await d.walk(); await d.sign("montevideo", "Zoé"); await d.leave(121);
    await page.locator("body").dispatchEvent("pointerdown"); await page.waitForFunction(() => localStorage.getItem("yopratiqo.public.montevideo.1") === null);
    await page.waitForLoadState(); await page.locator("#app nav").waitFor(); assert.ok(!(await d.opened()).includes("Zoé"));

    // Ana signs in now: nothing of Lia, Max or Zoé is hers to add.
    await d.signIn(ANA); assert.equal(await d.write(), ""); assert.equal(await d.question().count(), 0); assert.equal(await words(page), "");
    for (const text of ["Marktplatz", "Max", "Zoé"]) assert.ok(!(await d.opened()).includes(text), text);
    assert.deepEqual(d.errors, []);
    console.log("PASS " + name + ": visits without an account end, on open pages and in two tabs, and the next one starts empty.");
  } finally { await browser.close(); }
}

/** A stand-in for the learner's account: finished stops by person, as /api/yo/progress keeps them. */
function savedStops() {
  const rows = [], asked = [], state = { rows, asked, down: false, wait: null };
  state.join = context => context.route("**/api/yo/progress", async route => {
    const request = route.request(), claims = JSON.parse(Buffer.from(((await request.headerValue("authorization")) ?? "").split(".")[1] ?? "", "base64url").toString() || "null");
    if (state.down) return route.abort();
    asked.push(request.method() + " " + (claims?.sub ?? "nobody"));
    if (!claims || claims.exp * 1000 < Date.now()) return route.fulfill({ status: 401, json: { error: "Unauthorized" } });
    if (request.method() === "GET") {
      if (state.wait) await state.wait;
      return route.fulfill({ json: { snapshots: rows.filter(r => r.user_id === claims.sub) } }).catch(() => { /* The page is gone. */ });
    }
    const row = { user_id: claims.sub, ...request.postDataJSON() };
    if (!rows.some(r => ["user_id", "course_id", "module_id"].every(k => r[k] === row[k]))) rows.push(row);
    return route.fulfill({ json: { saved: true } }).catch(() => {});
  });
  state.of = id => rows.filter(r => r.user_id === id).map(r => r.course_id.replace("yopratiqo:es:montevideo-", "") + "/" + r.module_id);
  return state;
}
async function until(check, what) {
  for (let i = 0; i < 80; i++) { if (await check()) return; await new Promise(r => setTimeout(r, 100)); }
  assert.fail(what);
}
const quizzes = JSON.parse(readFileSync(new URL("../../lib/yo/spanish/valeriaPreview/stops.json", import.meta.url), "utf8"));

/** Ana's phone and tablet: a stop finished on one is finished on the other. */
async function twoDevices(engine, name) {
  const browser = await engine.launch(), account = savedStops();
  try {
    const own = async () => { const d = await device(await browser.newContext(phone)); await account.join(d.context); return d; };
    const mobile = await own(), tablet = await own(), voyageKey = "yopratiqo.public.montevideo.1";
    const heading = d => d.page.locator("h1").first().innerText();
    /** Answers the culture quiz of a stop, as a person would, from its last page. */
    const finishStop = async (d, stop) => {
      // The title is there before the page is awake. A save written that early has no known owner, and is hidden.
      await d.travel(); await d.page.locator("main button:enabled").first().waitFor();
      await d.page.evaluate(([k, stop]) => localStorage.setItem(k, JSON.stringify({ stop, phase: "quiz" })), [bookmark, stop]); await d.travel();
      await d.page.getByRole("button", { name: "Reprendre l’escale" }).click();
      for (const { answer } of quizzes[stop].quiz) {
        // Right after a new question, taps are ignored on purpose (a double tap must not answer it).
        await d.page.waitForTimeout(400); await d.page.locator(".yt-options button", { hasText: answer }).click();
        await d.page.waitForFunction(a => ![...document.querySelectorAll(".yt-options button")].some(b => b.textContent.includes(a)), answer, { timeout: 15000 });
      }
      await d.page.getByText(stop === 4 ? "Les cinq escales sont terminées" : "Escale terminée").waitFor();
    };

    // 1. The audio notebook: finished on the phone, the tablet starts at the next stop.
    await mobile.signIn(ANA); await finishStop(mobile, 0);
    await until(() => account.of(ANA).length === 1, "saved in Ana's account");
    assert.deepEqual(account.of(ANA), ["notebook/palacio-salvo"]);
    await tablet.signIn(ANA); await tablet.travel();
    await until(async () => await heading(tablet) === "Mercado del Puerto", "the tablet opens the second stop");
    await tablet.page.reload(); await until(async () => await heading(tablet) === "Mercado del Puerto", "and stays there");

    // 2. Without a network the stop waits on the phone, then leaves by itself.
    await mobile.travel(); account.down = true; await mobile.context.setOffline(true).then(() => mobile.context.setOffline(false));
    await finishStop(mobile, 1); await mobile.page.waitForTimeout(300); assert.equal(account.of(ANA).length, 1, "nothing could leave");
    account.down = false; await mobile.page.evaluate(() => window.dispatchEvent(new Event("online")));
    await until(() => account.of(ANA).length === 2, "sent once back online");

    // 3. The account answers late: the lesson can start, and is not interrupted.
    let answerNow; account.wait = new Promise(r => { answerNow = r; });
    await tablet.travel(); const begin = tablet.page.getByRole("button", { name: "Partir avec Yoppo" }); await begin.click();
    await tablet.page.getByRole("button", { name: "Jouer l’escale" }).waitFor(); answerNow(); account.wait = null;
    await tablet.page.waitForTimeout(400); assert.equal(await heading(tablet), "Mercado del Puerto", "the open stop stays open");
    await tablet.travel(); await until(async () => await heading(tablet) === "Ciudad Vieja", "the next visit is up to date");

    // 4. The French voyage: the last activity of a day, its message written with the words offered.
    const finishDay = async (d, day) => {
      await d.voyage("montevideo");
      await d.page.evaluate(([k, day]) => {
        const save = JSON.parse(localStorage.getItem(k)) ?? { week: 1, log: {}, seals: {}, tests: {}, cards: {}, muted: true };
        save.log["1-" + day] = { i: window.weekData.sessions[day].length - 1, notes: {}, text: { 0: "Mi mensaje" }, help: {}, missed: [], done: false };
        localStorage.setItem(k, JSON.stringify(save));
      }, [voyageKey, day]);
      await d.voyage("montevideo");
      await d.page.evaluate(day => { document.querySelector("yo-departure")?.shadowRoot?.querySelector("header button")?.click(); document.querySelector('[data-act="start:' + day + '"]').click(); }, day);
      const example = await d.page.evaluate(day => window.weekData.sessions[day].at(-1).example, day);
      const words = await d.page.evaluate(day => window.weekData.sessions[day].at(-1).words ?? null, day);
      if (await d.page.locator("textarea").isVisible()) await d.page.locator("textarea").fill(example);
      else for (const word of words) await d.page.locator(".bank").getByRole("button", { name: word, exact: true, disabled: false }).first().click();
      await d.page.locator('[data-act="check"]').click(); await d.page.locator('[data-act="accept"]').click();
      await d.page.getByText("Séance terminée").waitFor();
    };
    const days = d => d.page.evaluate(k => Object.entries(JSON.parse(localStorage.getItem(k))?.log ?? {}).filter(([, r]) => r.done).map(([k]) => k).sort(), voyageKey);
    await finishDay(mobile, 0);
    await until(() => account.of(ANA).includes("voyage/week-1-day-1"), "the first day is saved");
    await tablet.voyage("montevideo"); await until(async () => (await days(tablet)).join() === "1-0", "the tablet has the first day");
    await tablet.page.locator('[data-act="start:1"]').first().waitFor();
    assert.equal(await tablet.page.evaluate(k => JSON.parse(localStorage.getItem(k)).log["1-0"].text[0], voyageKey), undefined, "no message is made up");
    // The save is accepted again, and the finished day can be replayed.
    await tablet.voyage("montevideo"); assert.deepEqual(await days(tablet), ["1-0"]);
    assert.equal(await tablet.page.getByText("Ta progression ne peut pas").count(), 0);

    // 5. An old sign-in on the voyage page: the day waits, and leaves from the next YoPratiqo page.
    await tablet.signIn(ANA, true); await finishDay(tablet, 1); await tablet.page.waitForTimeout(300);
    assert.ok(!account.of(ANA).includes("voyage/week-1-day-2")); assert.deepEqual(await days(tablet), ["1-0", "1-1"]);
    await tablet.signIn(ANA); await tablet.page.goto(base + course);
    await until(() => account.of(ANA).includes("voyage/week-1-day-2"), "sent from another page");

    // 6. A lesson in progress on the phone is not interrupted by what the tablet did.
    account.wait = new Promise(r => { answerNow = r; });
    await mobile.voyage("montevideo"); await mobile.page.evaluate(() => { document.querySelector("yo-departure")?.shadowRoot?.querySelector("header button")?.click(); document.querySelector('[data-act="start:1"]').click(); });
    const question = await mobile.page.locator(".stage h1").innerText(); answerNow(); account.wait = null; await mobile.page.waitForTimeout(400);
    assert.equal(await mobile.page.locator(".stage h1").innerText(), question);
    await mobile.page.locator('[data-act="exit"]').click(); await until(async () => (await days(mobile)).join() === "1-0,1-1", "back on the map, the second day is there");

    // 7. The last days, the challenge and its stamp.
    for (const day of [2, 3, 4]) await finishDay(mobile, day);
    await mobile.page.locator('[data-act="culture"]').click(); await mobile.page.locator('[data-act="quiz"]').click();
    for (const [, , right] of await mobile.page.evaluate(() => window.weekData.weeks[0].quiz)) await mobile.page.locator(".options").getByText(right, { exact: true }).click();
    await mobile.page.getByText("Ton tampon est dans le Passeport.").waitFor();
    await until(() => account.of(ANA).length === 8, "two stops, five days and a stamp");
    await tablet.voyage("montevideo"); await until(async () => (await days(tablet)).length === 5, "five days on the tablet");
    assert.ok(await tablet.page.evaluate(k => !!JSON.parse(localStorage.getItem(k)).seals[1], voyageKey), "and the stamp");
    await tablet.voyage("montevideo"); assert.equal((await days(tablet)).length, 5);
    await tablet.page.screenshot({ path: ".next/two-devices-voyage-" + name + ".png" });
    await tablet.travel(); await tablet.page.screenshot({ path: ".next/two-devices-notebook-" + name + ".png" });

    // 8. Someone else on the tablet, then nobody: nothing of Ana's opens or leaves.
    const hers = account.of(ANA).length; account.asked.length = 0;
    await tablet.signIn(BEN); await tablet.travel(); await tablet.page.waitForTimeout(400); assert.equal(await heading(tablet), "Palacio Salvo");
    await tablet.voyage("montevideo"); await tablet.page.waitForTimeout(400); assert.equal(await tablet.walked("montevideo"), null);
    assert.ok(account.asked.length > 0 && account.asked.every(a => a === "GET " + BEN), account.asked.join()); assert.deepEqual(account.of(BEN), []);
    account.asked.length = 0; await tablet.signIn(null); await tablet.travel(); await tablet.voyage("montevideo"); await tablet.page.waitForTimeout(400);
    assert.deepEqual(account.asked, [], "signed out: the account is never asked"); assert.equal(account.of(ANA).length, hers);
    assert.deepEqual([...mobile.errors, ...tablet.errors], []);
    console.log("PASS " + name + ": two devices, no network, late answer, old sign-in, voyage days and stamp, second person, signed out.");
  } finally { await browser.close(); }
}

try {
  for (let i = 0; i < 100; i++) { if (await fetch(base + german).then(r => r.ok, () => false)) break; await new Promise(r => setTimeout(r, 200)); }
  const only = process.argv[2];
  // Three or four browsers at a time: more of them run out of memory on a laptop.
  for (const wave of [{ twoDevices }, { voyages, visits }, { restart, app: engine => engine === webkit && twoPeople(webkit, "app", true) }, { twoPeople }]) {
    const jobs = Object.entries(wave).filter(([job]) => !only || job === only).flatMap(([, job]) => [job(webkit, "iphone"), job(chromium, "android")]);
    for (const r of await Promise.allSettled(jobs)) if (r.status === "rejected") { console.error(r.reason); process.exitCode = 1; }
  }
} finally { server.kill(); }
