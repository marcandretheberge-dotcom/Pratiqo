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
const german = "/yo/langues/allemand/parcours/u01", japanese = "/yo/langues/japonais/parcours/module-1", notebook = "/yo/langues/espagnol/cours/uruguay/carnet-audio", course = "/yo/langues/italien/parcours?vue=classique&lang=fr";
const bookmark = "yo:montevideo:audio-notebook:v1", answer = "Ich heiße Ana und wohne in der Goethestraße 12.";
const quizzes = JSON.parse(readFileSync(new URL("../../lib/yo/spanish/valeriaPreview/stops.json", import.meta.url), "utf8"));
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
    /** Opens the culture quiz of a Montevideo stop, its last page. */
    async quizOf(stop, p = page) {
      // The title is there before the page is awake. A save written that early has no known owner, and is hidden.
      await this.travel(p); await p.locator("main button:enabled").first().waitFor();
      await p.evaluate(([k, stop]) => localStorage.setItem(k, JSON.stringify({ stop, phase: "quiz" })), [bookmark, stop]); await this.travel(p);
      await p.getByRole("button", { name: "Reprendre l’escale" }).click(); await p.locator(".yt-options button").first().waitFor();
    },
    /** Answers it, as a person would. */
    async finishStop(stop, p = page, open = true) {
      if (open) await this.quizOf(stop, p);
      for (const { answer } of quizzes[stop].quiz) {
        // Right after a new question, taps are ignored on purpose (a double tap must not answer it).
        await p.waitForTimeout(400); await p.locator(".yt-options button", { hasText: answer }).click();
        await p.waitForFunction(a => ![...document.querySelectorAll(".yt-options button")].some(b => b.textContent.includes(a)), answer, { timeout: 15000 });
      }
      await p.getByText(stop === 4 ? "Les cinq escales sont terminées" : "Escale terminée").waitFor();
    },
    /** The last activity of a voyage's day, its message written with the words offered. */
    async finishDay(city, day, p = page) {
      const key = "yopratiqo.public." + city + ".1"; await this.voyage(city, p);
      await p.evaluate(([k, day]) => {
        const save = JSON.parse(localStorage.getItem(k)) ?? { week: 1, log: {}, seals: {}, tests: {}, cards: {}, muted: true };
        save.log["1-" + day] = { i: window.weekData.sessions[day].length - 1, notes: {}, text: { 0: "Mi mensaje" }, help: {}, missed: [], done: false };
        localStorage.setItem(k, JSON.stringify(save));
      }, [key, day]);
      await this.voyage(city, p);
      await p.evaluate(day => { document.querySelector("yo-departure")?.shadowRoot?.querySelector("header button")?.click(); document.querySelector('[data-act="start:' + day + '"]').click(); }, day);
      const { example, words } = await p.evaluate(day => window.weekData.sessions[day].at(-1), day);
      if (await p.locator("textarea").isVisible()) await p.locator("textarea").fill(example);
      else for (const word of words) await p.locator(".bank").getByRole("button", { name: word, exact: true, disabled: false }).first().click();
      await p.locator('[data-act="check"]').click(); await p.locator('[data-act="accept"]').click();
      await p.getByText("Séance terminée").waitFor();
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
    await d.travel(); await d.page.locator("main button:enabled").first().waitFor(); // Awake: a page that is still loading cannot notice anything.
    await context.setOffline(true); await d.signIn(null);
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

const OFFER = "Première mission réussie!", END = "Terminer ma visite";
const notice = p => p.locator(".yo-guest-notice, .guest-notice"), sheet = (p, title) => p.getByRole("dialog", { name: title, exact: true });
const tap = (box, label) => box.getByText(label, { exact: true }).click();
// Long enough for an offer that should not come: it waits 0.7 s for a quiet moment.
const quiet = async (p, why) => { await p.waitForTimeout(1600); assert.equal(await p.locator("dialog[open]").count(), 0, why); };
/** Opens a voyage and skips its departure film, shown the first time. */
const land = async (d, city, p = d.page) => {
  await d.voyage(city, p);
  await p.evaluate(async () => { for (let i = 0; i < 12; i++) { const skip = document.querySelector("yo-departure")?.shadowRoot?.querySelector("header button"); if (skip) return skip.click(); await new Promise(r => setTimeout(r, 60)); } });
};
const leave = p => p.locator(".yo-guest-footer, .guest-foot").getByText(END).click();

/** Without an account: one notice before the first lesson, one offer after the first mission. */
async function guests(engine, name) {
  const browser = await engine.launch();
  const shot = (p, what) => p.screenshot({ path: ".next/guest-" + what + "-" + name + ".png" });
  try {
    // 1. The notice comes before the first lesson. Read once, it is gone for this visit, on the voyages too.
    let d = await device(await browser.newContext(phone)), { page } = d;
    await page.goto(base + german + "?lang=fr"); await notice(page).waitFor();
    assert.equal((await notice(page).locator("p").innerText()).trim(), "En mode invité, tu repars à zéro à ta prochaine visite. Connecte-toi pour conserver ta progression.");
    assert.match(await notice(page).locator("a").getAttribute("href"), /^\/login\?next=%2Fyo%2Flangues%2Fallemand/); await shot(page, "notice");
    // This lesson goes straight to its current step, below the top of the page: the notice follows until it is read.
    await page.evaluate(() => scrollTo(0, 700)); await page.waitForFunction(() => scrollY > 300);
    assert.equal(await page.evaluate(() => Math.round(document.querySelector(".yo-guest-notice").getBoundingClientRect().top)), 0, "the notice stays in view");
    // A lesson that fills the screen keeps its own buttons on it.
    await page.goto(base + japanese + "?lang=fr"); await notice(page).waitFor();
    const following = page.locator("footer button", { hasText: "Suivant" }); await following.waitFor();
    const { y, height } = await following.boundingBox(), room = [await page.evaluate(() => innerHeight), y + height];
    assert.ok(room[1] <= room[0] + 1, "the lesson's buttons stay on the screen: " + room); await shot(page, "full-screen");
    await land(d, "montevideo"); await notice(page).waitFor(); await shot(page, "voyage");
    await tap(notice(page), "Compris"); assert.equal(await notice(page).count(), 0);
    await d.voyage("bologne"); assert.equal(await notice(page).count(), 0);
    await d.travel(); await page.locator(".yo-guest-footer").waitFor(); assert.equal(await notice(page).count(), 0, "read once");

    // 2. Yoppo's offer after the first finished stop. « Plus tard »: the lesson goes on, and nothing asks again.
    await quiet(page, "no offer before a mission is finished");
    await d.finishStop(0); await sheet(page, OFFER).waitFor(); await shot(page, "offer");
    await tap(sheet(page, OFFER), "Plus tard"); await sheet(page, OFFER).waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Mercado del Puerto" }).click(); assert.equal(await page.locator("h1").first().innerText(), "Mercado del Puerto", "the next stop opens");
    await d.finishStop(1); await quiet(page, "a second stop"); await d.finishDay("montevideo", 0); await quiet(page, "a voyage"); await page.reload(); await quiet(page, "a reload");
    assert.deepEqual(d.errors, []); await d.context.close();

    // 3. The same on a voyage first. The offer waits through a reload, and leads to signing in, then to the usual question.
    for (const city of ["bologne", "montevideo"]) {
      d = await device(await browser.newContext(phone)); ({ page } = d);
      await d.finishDay(city, 0); await page.reload(); await sheet(page, OFFER).waitFor(); assert.equal(await notice(page).count(), 0, "seen before the lesson"); await shot(page, "voyage-offer");
      await tap(sheet(page, OFFER), "Garder ma progression"); await page.waitForURL(/\/login\?next=%2Fyo%2Flangues%2F/);
      await d.voyage(city); await quiet(page, "coming back without signing in"); assert.equal(await notice(page).count(), 0);
      await d.signIn(ANA); await d.voyage(city); await d.question().waitFor(); await d.reply(YES);
      await page.waitForFunction(c => localStorage.getItem("yopratiqo.public." + c + ".1")?.includes("Mi mensaje"), city);
      // Signed in: no notice, no offer, no visit to end.
      await page.waitForLoadState(); assert.equal(await page.locator(".guest-notice, .guest-foot").count(), 0);
      await d.travel(); await page.locator("main button:enabled").first().waitFor(); assert.equal(await page.locator(".yo-guest-notice, .yo-guest-footer").count(), 0);
      assert.deepEqual(d.errors, []); await d.context.close();
    }
    console.log("PASS " + name + ": notice once, offer once, later means later, signing in from the offer.");
  } finally { await browser.close(); }
}

/** « Terminer ma visite »: nothing of it is left for the next person, in any tab, or for an account. */
async function leaving(engine, name) {
  const browser = await engine.launch();
  const shot = (p, what) => p.screenshot({ path: ".next/guest-" + what + "-" + name + ".png" });
  try {
    // 1. « Terminer ma visite » from the lesson, with a written answer on the screen and the same lesson in another tab.
    let d = await device(await browser.newContext(phone)), { page } = d;
    const mine = "Ich bin Lia und wohne am Marktplatz."; await d.write(); await page.locator("#german-draft").fill(mine);
    await page.waitForFunction(a => Object.values(localStorage).includes(a), mine);
    const other = await d.tab(); assert.equal(await d.write(other), mine);
    await page.locator(`[data-testid="cookie-consent-banner"] button`).nth(1).click();
    await leave(page); await shot(page, "end"); await tap(sheet(page, "Terminer ta visite?"), "Continuer d’apprendre");
    assert.equal(await page.locator("#german-draft").inputValue(), mine, "nothing is closed by looking");
    await leave(page); await tap(sheet(page, "Terminer ta visite?"), END); await page.getByRole("heading", { name: "Visite terminée" }).waitFor(); await shot(page, "ended");
    assert.ok(!(await page.locator("body").innerHTML()).includes("Marktplatz")); assert.ok(!(await d.opened()).includes("Marktplatz"));
    await other.waitForFunction(() => !document.documentElement.innerHTML.includes("Marktplatz") && !(document.querySelector("#german-draft")?.value ?? "").includes("Marktplatz")); await other.close();
    // The next person: an empty lesson, and their own notice.
    await page.getByText("Commencer une nouvelle visite").click(); await page.waitForURL(/\/yo\?lang=fr/); await notice(page).waitFor();
    assert.equal(await d.write(), "", "the next person starts empty"); assert.equal(await d.place(), null);
    // Nothing of the ended visit is offered to an account.
    await d.signIn(ANA); await d.travel(); assert.equal(await d.question().count(), 0); await d.signIn(null);
    assert.deepEqual(d.errors, []); await d.context.close();

    // 2. From the voyage pages themselves.
    for (const city of ["bologne", "montevideo"]) {
      d = await device(await browser.newContext(phone)); ({ page } = d);
      await land(d, city); await tap(notice(page), "Compris"); await d.walk(); await d.sign(city, "Max"); await land(d, city);
      await leave(page); await tap(sheet(page, "Terminer ta visite?"), END); await page.getByRole("heading", { name: "Visite terminée" }).waitFor(); await shot(page, "voyage-ended");
      assert.equal(await d.walked(city), null); await d.voyage(city); assert.equal(await d.walked(city), null, "the next person starts empty"); await notice(page).waitFor();
      assert.deepEqual(d.errors, []); await d.context.close();
    }

    // 3. The page menu has it too, in the language of the lesson.
    d = await device(await browser.newContext(phone)); ({ page } = d);
    await page.goto(base + "/yo/langues/espagnol/voyage?lang=en"); await notice(page).waitFor(); await page.locator(".product-menu-trigger").first().click();
    await shot(page, "menu"); await page.locator(".yo-guest-menu:visible").click(); await sheet(page, "End your visit?").waitFor(); await page.keyboard.press("Escape"); await sheet(page, "End your visit?").waitFor({ state: "detached" });
    assert.deepEqual(d.errors, []);
    console.log("PASS " + name + ": end of visit in lessons and voyages, two tabs, the page menu.");
  } finally { await browser.close(); }
}

/** Two lessons open at once: an answer in one tab counts for the whole visit. */
async function tabs(engine, name) {
  const browser = await engine.launch();
  try {
    // The case found in review: both lessons were open before the first mission ended.
    let d = await device(await browser.newContext(phone)), { page } = d, other = await d.tab();
    await d.quizOf(1, other); await d.quizOf(0);
    await d.finishStop(0, page, false); await sheet(page, OFFER).waitFor(); await tap(sheet(page, OFFER), "Plus tard"); await sheet(page, OFFER).waitFor({ state: "detached" });
    await d.finishStop(1, other, false); await quiet(other, "« Plus tard » holds in the other tab"); await quiet(page, "and in the first one");
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("pratiqo.learning-guest.v1")).offer), "done");
    // A voyage, a lesson opened later, a reload: still nothing.
    await d.finishDay("bologne", 0, other); await quiet(other, "a voyage"); await other.reload(); await quiet(other, "a reload"); await d.travel(); await quiet(page, "a new page");
    assert.deepEqual(d.errors, []); await d.context.close();

    // The offer is on screen in both tabs, a lesson and a voyage: one answer closes both, whichever tab it comes from.
    for (const from of ["lesson", "voyage"]) {
      d = await device(await browser.newContext(phone)); ({ page } = d); other = await d.tab();
      await d.travel(); await notice(page).waitFor(); await land(d, "montevideo", other); await notice(other).waitFor();
      await tap(notice(from === "lesson" ? page : other), "Compris"); for (const p of [page, other]) await notice(p).waitFor({ state: "detached" });
      await d.finishStop(0); await sheet(page, OFFER).waitFor(); await land(d, "montevideo", other); await sheet(other, OFFER).waitFor();
      await tap(sheet(from === "lesson" ? page : other, OFFER), "Plus tard"); for (const p of [page, other]) await sheet(p, OFFER).waitFor({ state: "detached" });
      for (const p of [page, other]) { await p.reload(); await quiet(p, "answered from the " + from); }
      assert.deepEqual(d.errors, []); await d.context.close();
    }
    console.log("PASS " + name + ": « Plus tard » and « Compris » hold in every tab of the visit.");
  } finally { await browser.close(); }
}

/** What leaving a lesson says, and the course that signing in comes back to. */
async function courses(engine, name) {
  const browser = await engine.launch(), KEEP = "Quitter et garder ma place", BACK = "Retour au carnet";
  try {
    const d = await device(await browser.newContext(phone)), { page } = d, open = async () => { await d.travel(); await page.locator("main button:enabled").first().waitFor(); await page.getByRole("button", { name: /Partir avec Yoppo|Reprendre l’escale/ }).click(); };
    // The cookie banner covers part of a phone screen until it is answered, for everyone.
    await d.travel(); await page.getByRole("button", { name: /^(?:Necessary only|Nécessaires seulement)$/ }).click();
    await open(); assert.equal(await page.getByText(KEEP).count(), 0, "a guest's place is not kept"); await page.getByRole("button", { name: BACK, exact: true }).click();
    await page.getByRole("button", { name: /Partir avec Yoppo|Reprendre l’escale/ }).waitFor(); await page.screenshot({ path: ".next/guest-back-" + name + ".png" });

    const map = "/yo/langues/espagnol/cours/", seen = () => page.evaluate(() => document.querySelector("#app nav") ? "voyage" : document.querySelector("[data-map-design], .es-course-start, .es-map-heading") ? "map" : "course");
    for (const [path, what] of [["/yo/langues/italien/parcours?vue=classique&lang=fr", "course"], [map + "uruguay?vue=carnet&lang=fr", "map"], [map + "uruguay?niveau=A2&lang=fr", "map"], [map + "republique-dominicaine?niveau=A2&lang=fr", "map"]]) {
      await d.signIn(null); await page.goto(base + path); const link = page.locator(".yo-guest-footer a"); await link.waitFor(); const title = await page.locator("h1").first().textContent(), next = page.locator(".es-next-lesson"), lesson = await next.count() && await next.textContent();
      assert.equal(await seen(), what, path); await link.click(); await page.waitForURL(/\/login\?/);
      const back = new URL(page.url()).searchParams.get("next"); assert.equal(back, path, "kept while signing in");
      await d.signIn(ANA); await page.goto(base + back); await page.locator("h1").first().waitFor();
      // The account is asked, once, about what the guest did just before: answered here, then the course is behind.
      await page.waitForTimeout(700); if (await d.question().count()) await d.reply(NO);
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, path, "no detour to another entrance");
      assert.deepEqual([await seen(), await page.locator("h1").first().textContent(), await next.count() && await next.textContent()], [what, title, lesson], path);
    }
    // An account keeps its place, and is told so.
    await open(); await page.getByRole("button", { name: KEEP, exact: true }).waitFor(); assert.equal(await page.getByRole("button", { name: BACK, exact: true }).count(), 0);
    assert.deepEqual(d.errors, []);
    console.log("PASS " + name + ": a guest goes back to the notebook, and signing in comes back to the same course and level.");
  } finally { await browser.close(); }
}

try {
  for (let i = 0; i < 100; i++) { if (await fetch(base + german).then(r => r.ok, () => false)) break; await new Promise(r => setTimeout(r, 200)); }
  const only = process.argv[2]?.split(",");
  // Three or four browsers at a time: more of them run out of memory on a laptop.
  for (const wave of [{ tabs, courses }, { guests, leaving }, { voyages, visits }, { restart, app: engine => engine === webkit && twoPeople(webkit, "app", true) }, { twoPeople }]) {
    const jobs = Object.entries(wave).filter(([job]) => !only || only.includes(job)).flatMap(([, job]) => [job(webkit, "iphone"), job(chromium, "android")]);
    for (const r of await Promise.allSettled(jobs)) if (r.status === "rejected") { console.error(r.reason); process.exitCode = 1; }
  }
} finally { server.kill(); }
