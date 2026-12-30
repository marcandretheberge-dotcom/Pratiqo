import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { addGuestLessons, addGuestTab, answerOffer, declineGuest, endVisit, guestCookie, guestOffer, guestSession, guestTold, isPersonalSave, isProgress, joinSaves, MONTEVIDEO, noteGuest, NOTEBOOK_PHASES, openLessons,
  OWNER_KEY, QUESTION, settleLearningOwner, signedInOwner, stillVisiting, tellGuest, VISITOR, VOYAGE, type Disk } from "../../lib/yo/learningOwner";
import { GUEST_WORDS } from "../../lib/yo/guestVisit";
import { learningOwnerScript, target } from "../../scripts/build-learning-owner.mjs";
import { phases } from "../../lib/yo/spanish/valeriaPreview/course";
import { arrivalKey } from "../../lib/yo/spanish/montevideoArrival";
import { TRIP_STORAGE_KEY } from "../../lib/yo/spanish/uruguayTrip";
import { tapProgressKey } from "../../lib/yo/practice/tapProgress";

const ANA = "aaaaaaaa-0000-4000-8000-000000000001", BEN = "bbbbbbbb-0000-4000-8000-000000000002";
function disk(limit = Infinity, start: Record<string, string> = {}) {
  const map = new Map(Object.entries(start));
  const size = () => [...map].reduce((total, [k, v]) => total + k.length + v.length, 0);
  const api: Disk & { open: () => Record<string, string>; all: () => Record<string, string> } = {
    get length() { return map.size; }, key: i => [...map.keys()][i] ?? null, getItem: k => map.get(k) ?? null, removeItem: k => { map.delete(k); },
    setItem(k, v) { const old = map.get(k); map.set(k, v); if (size() > limit) { if (old === undefined) map.delete(k); else map.set(k, old); throw new DOMException("full", "QuotaExceededError"); } },
    all: () => Object.fromEntries(map), open: () => Object.fromEntries([...map].filter(([k]) => isPersonalSave(k))),
  };
  return api;
}
const answer = "yo.italian.production.v1.u01.0", german = "yopratiqo:german-draft:u01:v1", place = MONTEVIDEO.notebook;
const at = (stop: number, phase: string) => JSON.stringify({ phase, stop });

test("the next person never sees the previous person's lessons or written answers, and nothing is lost", () => {
  const d = disk();
  const ana = { [answer]: "Mi chiamo Ana e abito in Via Roma", [german]: "Ich heiße Ana", [place]: at(3, "quiz") };
  settleLearningOwner(d, ANA);
  for (const [k, v] of Object.entries(ana)) d.setItem(k, v);
  settleLearningOwner(d, VISITOR);
  assert.deepEqual(d.open(), {}, "signed out: an empty course");
  settleLearningOwner(d, BEN);
  assert.deepEqual(d.open(), {}, "another account: an empty course");
  d.setItem(answer, "Sono Ben");
  settleLearningOwner(d, ANA);
  assert.deepEqual(d.open(), ana, "Ana finds everything again");
  settleLearningOwner(d, BEN);
  assert.deepEqual(d.open(), { [answer]: "Sono Ben" });
});

const NOW = 1_800_000_000_000, MINUTE = 60_000, S1 = "session-0001", S2 = "session-0002";
/** A visitor who did two things in one browser session. */
function visitor(start: Record<string, string> = {}, session = S1) {
  const d = disk(Infinity, start);
  settleLearningOwner(d, VISITOR); noteGuest(d, session, NOW);
  d.setItem(place, at(1, "fact1")); d.setItem(answer, "Ciao, sono Lia");
  return d;
}
const lia = { [place]: at(1, "fact1"), [answer]: "Ciao, sono Lia" };

test("signing in never takes a visitor's lessons: the person is asked, and only a yes adds them", () => {
  const d = visitor();
  settleLearningOwner(d, ANA);
  assert.deepEqual(d.open(), {}, "before any answer, nothing of the visitor's is open");
  const offer = guestOffer(d, ANA, S1, NOW + 5 * MINUTE);
  assert.ok(offer, "the visit going on now");
  settleLearningOwner(d, ANA);
  assert.deepEqual(d.open(), {}, "reloading is not an answer");
  assert.equal(addGuestLessons(d, ANA, offer, S1, NOW + 5 * MINUTE), true);
  assert.deepEqual(d.open(), lia);
  assert.equal(guestOffer(d, ANA, S1, NOW), null, "asked once");
  settleLearningOwner(d, VISITOR); assert.deepEqual(d.open(), {}, "they left the visitor's side");
  settleLearningOwner(d, BEN); assert.deepEqual(d.open(), {}); assert.equal(guestOffer(d, BEN, S1, NOW), null, "the next account is offered nothing");
  settleLearningOwner(d, ANA); assert.deepEqual(d.open(), lia);
});

const closed = (d: ReturnType<typeof disk>) => Object.entries(d.all()).filter(([name]) => name.startsWith("pratiqo.learning-shelf.v1.closed-")).map(([, value]) => value);

test("after a no, the refused lessons open for no one, and the next visit is a new one", () => {
  const d = visitor();
  settleLearningOwner(d, ANA); assert.ok(guestOffer(d, ANA, S1, NOW));
  declineGuest(d, ANA, NOW); d.setItem(german, "Ana");
  // The next person without an account, even in the same browser session, sees nothing of Lia's.
  for (const [session, minutes] of [[S1, 1], [S2, 2]] as const) {
    settleLearningOwner(d, VISITOR); assert.deepEqual(d.open(), {}, "closed as soon as the answer is given");
    assert.equal(noteGuest(d, session, NOW + minutes * MINUTE), "ready"); assert.deepEqual(d.open(), {});
    for (const account of [ANA, BEN]) {
      settleLearningOwner(d, account);
      assert.equal(guestOffer(d, account, session, NOW + minutes * MINUTE), null, "nothing new to offer");
      assert.equal(addGuestLessons(d, account, "any mark", session, NOW + minutes * MINUTE), false);
      assert.deepEqual(d.open(), account === ANA ? { [german]: "Ana" } : {});
    }
  }
  assert.deepEqual(closed(d).sort(), Object.values(lia).sort(), "kept on the device, not deleted");
});

test("a no counts for the lessons offered, not for what the next person does", () => {
  const d = visitor();
  settleLearningOwner(d, ANA); guestOffer(d, ANA, S1, NOW); declineGuest(d, ANA, NOW);
  settleLearningOwner(d, VISITOR); noteGuest(d, S2, NOW + MINUTE); d.setItem(answer, "Sono Max"); d.setItem(german, "Ich bin Max");
  // Ana can be asked again, about these lessons only; so could another account.
  for (const account of [ANA, BEN]) {
    const copy = disk(Infinity, d.all()); settleLearningOwner(copy, account);
    const offer = guestOffer(copy, account, S2, NOW + 2 * MINUTE); assert.ok(offer, account);
    assert.equal(addGuestLessons(copy, account, offer, S2, NOW + 2 * MINUTE), true);
    assert.deepEqual(copy.open(), { [answer]: "Sono Max", [german]: "Ich bin Max" }, "nothing of Lia's comes along");
    settleLearningOwner(copy, VISITOR); noteGuest(copy, "session-0003", NOW + 3 * MINUTE); assert.deepEqual(copy.open(), {});
  }
  // A second no closes these too, beside the first ones.
  settleLearningOwner(d, ANA); guestOffer(d, ANA, S2, NOW); declineGuest(d, ANA, NOW);
  assert.deepEqual(closed(d).sort(), [...Object.values(lia), "Sono Max", "Ich bin Max"].sort());
});

test("a visit ends with its browser session or after two hours, and the next one starts empty", () => {
  // The visit goes on: everything is there.
  for (const minutes of [0, 1, 119]) { const d = visitor(); noteGuest(d, S1, NOW + minutes * MINUTE); assert.deepEqual(d.open(), lia); }
  const over = { "two hours later": [S1, NOW + 120 * MINUTE], "the browser was closed": [S2, NOW + MINUTE], "the clock moved back": [S1, NOW - MINUTE], "no cookie": ["", NOW] } as const;
  for (const [why, [session, now]] of Object.entries(over)) {
    const d = visitor();
    assert.equal(stillVisiting(d, session, true, now), false, why); assert.equal(noteGuest(d, session, now), "ready");
    assert.deepEqual(d.open(), {}, why); assert.deepEqual(closed(d).sort(), Object.values(lia).sort());
    // Whoever signs in next is offered nothing of theirs, only what the new visit adds.
    settleLearningOwner(d, ANA); assert.equal(guestOffer(d, ANA, session, now), null, why);
    settleLearningOwner(d, VISITOR); assert.deepEqual(d.open(), {}); d.setItem(answer, "Sono Max"); settleLearningOwner(d, ANA);
    const offer = guestOffer(d, ANA, session, now); assert.equal(!!offer, session !== "", why);
    if (offer) { addGuestLessons(d, ANA, offer, session, now); assert.deepEqual(d.open(), { [answer]: "Sono Max" }); }
  }
  // It also ends while an account is open: the visitor's side is closed before anyone looks at it.
  const d = visitor(); settleLearningOwner(d, ANA); noteGuest(d, S2, NOW + MINUTE); settleLearningOwner(d, VISITOR); assert.deepEqual(d.open(), {});
  // Two hours count from the last sign of life, not from the start.
  const long = visitor();
  for (let minutes = 50; minutes <= 500; minutes += 50) assert.equal(stillVisiting(long, S1, true, NOW + minutes * MINUTE), true);
  noteGuest(long, S1, NOW + 610 * MINUTE); assert.deepEqual(long.open(), lia);
  assert.equal(stillVisiting(long, S1, false, NOW + 700 * MINUTE), true); assert.equal(stillVisiting(long, S1, false, NOW + 730 * MINUTE), false, "looking is not a sign of life");
});

test("lessons are offered only during the visit they were made in, to the first account that signs in", () => {
  const offered = (session: string, now: number, d = visitor()) => [ANA, BEN].map(account => { settleLearningOwner(d, account); return !!guestOffer(d, account, session, now); });
  assert.deepEqual(offered(S1, NOW + 119 * MINUTE), [true, false], "and only to the first account that signs in");
  for (const [session, now] of [[S1, NOW + 120 * MINUTE], [S1, NOW - MINUTE], ["", NOW], [S2, NOW]] as const) assert.deepEqual(offered(session, now), [false, false]);
  // Someone who only looked around has nothing to add.
  const looked = disk(); settleLearningOwner(looked, VISITOR); noteGuest(looked, S1, NOW); looked.setItem("yo:departure:v1:bologne", "seen");
  assert.deepEqual(offered(S1, NOW, disk(Infinity, looked.all())), [false, false]);
  looked.setItem(answer, "Ciao"); assert.deepEqual(offered(S1, NOW, looked), [true, false]);
  assert.equal(guestSession("a=1; " + guestCookie(S1, true).split(";")[0] + "; b=2"), S1);
  assert.doesNotMatch(guestCookie(S1, true), /Max-Age|Expires/i, "ends with the browser session");
  assert.match(guestCookie("", false), /Max-Age=0/);
});

test("closing a visit survives an interruption and a full device, and shows nothing meanwhile", () => {
  for (let steps = 0; steps < 8; steps++) {
    const d = visitor(); d.setItem(german, "Lia"); let left = steps;
    const step = () => { if (left-- <= 0) throw Error("tab closed"); };
    const stop: Disk = { get length() { return d.length; }, key: d.key, getItem: d.getItem, removeItem(k) { step(); d.removeItem(k); }, setItem(k, v) { step(); d.setItem(k, v); } };
    try { noteGuest(stop, S2, NOW + MINUTE); } catch { /* The tab was closed here. */ }
    noteGuest(d, S2, NOW + 2 * MINUTE);
    assert.deepEqual(d.open(), {}, "step " + steps); for (const value of [...Object.values(lia), "Lia"]) assert.ok(closed(d).includes(value), value);
  }
  // No room to put them away: the page says so instead of opening them.
  const tight = disk(4630); settleLearningOwner(tight, VISITOR); noteGuest(tight, S1, NOW); tight.setItem(answer, "A".repeat(4440));
  assert.equal(noteGuest(tight, S2, NOW), "full"); assert.equal(tight.getItem(answer)?.length, 4440, "nothing lost");
  assert.equal(noteGuest(tight, S2, NOW + MINUTE), "full", "and it says so again");
});

/** A browser just big enough for a page to start in. */
function browser(t: TestContext) {
  const jar = new Map<string, string>(), local = disk(), tabs = new Map<string, ReturnType<typeof disk>>(), clock = { now: NOW };
  t.mock.method(Date, "now", () => clock.now);
  const page = { get cookie() { return [...jar].map(([k, v]) => k + "=" + v).join("; "); },
    set cookie(line: string) { const [k, v] = line.split(";")[0].split("="); if (/Max-Age=0/.test(line)) jar.delete(k); else jar.set(k, v); } };
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const fake = { document: page, location: { protocol: "https:" }, localStorage: local, sessionStorage: undefined as unknown };
  const before = Object.fromEntries(Object.keys(fake).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  for (const [name, value] of Object.entries(fake)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  t.after(() => { for (const [name, was] of Object.entries(before)) { if (was) Object.defineProperty(globalThis, name, was); else Reflect.deleteProperty(globalThis, name); } });
  return { local, clock, jar,
    signIn(id: string | null) { if (id) jar.set("sb-x-auth-token", "base64-" + b64({ access_token: ["h", b64({ sub: id }), "s"].join(".") })); else jar.delete("sb-x-auth-token"); },
    /** Closing the browser ends session cookies and empties every tab; reopening its last session keeps them. */
    restart(restored = false) { if (!restored) { jar.delete("pratiqo_guest"); tabs.clear(); } },
    open(tab = "first") { if (!tabs.has(tab)) tabs.set(tab, disk()); Object.defineProperty(globalThis, "sessionStorage", { value: tabs.get(tab), configurable: true, writable: true }); return Object.assign(openLessons(), { tab: tabs.get(tab)! }); } };
}

test("on a shared device: one page after another, tab by tab", t => {
  const b = browser(t);
  let visit = b.open(); b.local.setItem(answer, "Ciao, sono Lia"); visit.tab.setItem("yo.test-pass.x", "Lia, half done");
  b.clock.now += 100 * MINUTE; visit = b.open(); assert.equal(b.local.getItem(answer), "Ciao, sono Lia", "the same visit"); assert.equal(visit.tab.getItem("yo.test-pass.x"), "Lia, half done");
  // The browser reopens its last session: within two hours it is the same visit, after that it is not.
  b.restart(true); b.clock.now += 119 * MINUTE; b.open(); assert.equal(b.local.getItem(answer), "Ciao, sono Lia");
  const first = b.jar.get("pratiqo_guest"); assert.match(first ?? "", /^\d+-\d+-\d+-\d+$/, "a number and nothing else, as the privacy policy says");
  b.restart(true); b.clock.now += 121 * MINUTE; visit = b.open();
  assert.notEqual(b.jar.get("pratiqo_guest"), first, "a new visit has a new number"); assert.deepEqual(b.local.open(), {}); assert.deepEqual(visit.tab.open(), {}, "unfinished tests kept by the tab too");
  // A second tab still holds something of Max's; his visit is refused in the first one.
  b.local.setItem(answer, "Sono Max"); visit.tab.setItem("yo.test-pass.x", "Max"); const second = b.open("second"); second.tab.setItem("yo.test-pass.y", "Max, second tab");
  b.signIn(ANA); visit = b.open(); assert.ok(visit.offer); assert.deepEqual([b.local.open(), visit.tab.open()], [{}, {}]);
  answerOffer(visit, false); assert.equal(b.jar.has("pratiqo_guest"), false);
  b.signIn(null);
  for (const tab of ["first", "second"]) { visit = b.open(tab); assert.equal(visit.offer, null); assert.deepEqual([b.local.open(), visit.tab.open()], [{}, {}], tab); }
  // Someone new does a lesson, and Ana may add it: hers, and only that.
  b.local.setItem(answer, "Sono Zoé"); visit.tab.setItem("yo.test-pass.x", "Zoé");
  b.signIn(ANA); visit = b.open("second"); assert.ok(visit.offer);
  // More is written in another tab while the question is open: it is asked again rather than half answered.
  const other = { ...visit, offer: "older mark" }; answerOffer(other, true); assert.deepEqual(b.local.open(), {}); assert.equal(b.jar.has("pratiqo_guest"), true);
  answerOffer(visit, true); assert.deepEqual([b.local.open(), visit.tab.open()], [{ [answer]: "Sono Zoé" }, { "yo.test-pass.x": "Zoé" }]);
  b.signIn(null); visit = b.open("second"); assert.deepEqual([b.local.open(), visit.tab.open()], [{}, {}]);
  for (const kept of ["Ciao, sono Lia", "Sono Max"]) assert.ok(closed(b.local).includes(kept), "kept on the device");
});

test("« Terminer ma visite » closes this visit for everyone, and nothing else", t => {
  const b = browser(t);
  // Ana's own lessons wait on her shelf throughout.
  b.signIn(ANA); b.open(); b.local.setItem(answer, "Sono Ana"); b.signIn(null);
  let visit = b.open(); b.local.setItem(answer, "Ciao, sono Lia"); visit.tab.setItem("yo.test-pass.x", "Lia, half done");
  const before = b.jar.get("pratiqo_guest");
  endVisit(visit); assert.deepEqual([b.local.open(), visit.tab.open(), b.jar.has("pratiqo_guest")], [{}, {}, false], "closed at once");
  // A lesson still on the screen saves a moment later: that stays closed too.
  b.local.setItem(answer, "Ciao, sono Lia e scrivo ancora");
  visit = b.open(); assert.deepEqual([b.local.open(), visit.tab.open()], [{}, {}], "the next person starts empty"); assert.notEqual(b.jar.get("pratiqo_guest"), before);
  for (const id of [BEN, ANA]) { b.signIn(id); visit = b.open(); assert.equal(visit.offer, null, "nobody is offered an ended visit"); }
  assert.deepEqual(b.local.open(), { [answer]: "Sono Ana" });
  assert.ok(closed(b.local).includes("Ciao, sono Lia"), "kept on the device, as the privacy policy says");
  // A signed-in person has no visit to end, and an old page cannot end someone else's.
  endVisit(visit); assert.deepEqual(b.local.open(), { [answer]: "Sono Ana" });
  b.signIn(null); const old = b.open(); b.signIn(ANA); b.open(); endVisit(old); assert.deepEqual(b.local.open(), { [answer]: "Sono Ana" });
  b.signIn(null); const first = b.open(); b.clock.now += 121 * MINUTE; b.open("second"); b.local.setItem(answer, "Sono Max"); endVisit(first);
  assert.deepEqual(b.local.open(), { [answer]: "Sono Max" }, "a page left open from an earlier visit");
});

test("the notice and Yoppo's offer are said once per visit, and again to the next person", t => {
  const b = browser(t), said = () => { const { notice, offer } = guestTold(); return [notice, offer]; };
  b.open(); assert.deepEqual(said(), [false, ""]);
  tellGuest({ notice: true }); tellGuest({ offer: "due" }); b.clock.now += 30 * MINUTE; b.open("second"); assert.deepEqual(said(), [true, "due"], "the offer waits through a reload, in any tab");
  tellGuest({ offer: "done" }); b.clock.now += 100 * MINUTE; b.open(); assert.deepEqual(said(), [true, "done"], "« Plus tard » lasts the whole visit");
  // A second tab, opened before the answer, ends a mission too: it can't take the answer back. Nor what was read.
  for (const late of [{ offer: "due" }, { offer: "" }, { notice: false }, {}] as const) { tellGuest(late); assert.deepEqual(said(), [true, "done"], JSON.stringify(late)); }
  b.open("second"); assert.deepEqual(said(), [true, "done"]);
  b.clock.now += 121 * MINUTE; b.open(); assert.deepEqual(said(), [false, ""], "the next visit is someone else");
  tellGuest({ notice: true, offer: "done" }); endVisit(b.open()); b.open(); assert.deepEqual(said(), [false, ""]);
  // Being told something is not a sign of life, and says nothing once the visit is over.
  const at = () => (JSON.parse(b.local.getItem("pratiqo.learning-guest.v1")!) as { at: number }).at, was = at();
  b.clock.now += 5 * MINUTE; tellGuest({ notice: true }); assert.equal(at(), was);
  endVisit(b.open()); tellGuest({ notice: true }); assert.deepEqual(said(), [false, ""]);
  assert.equal(GUEST_WORDS.fr.notice.join(""), "En mode invité, tu repars à zéro à ta prochaine visite. Connecte-toi pour conserver ta progression.");
  assert.deepEqual([GUEST_WORDS.fr.offer[3], GUEST_WORDS.fr.end], ["Plus tard", "Terminer ma visite"]);
});

test("on a device used before this protection, no page opens the older lessons", t => {
  const b = browser(t); b.local.setItem(answer, "Von früher."); b.local.setItem(german, "Von früher.");
  for (const who of [null, ANA, null, BEN]) {
    b.signIn(who); const visit = b.open("first");
    assert.deepEqual([visit.saves, visit.offer, b.local.open()], ["ready", null, {}], who ?? "signed out");
  }
  assert.equal(Object.values(b.local.all()).filter(value => value === "Von früher.").length, 2, "kept on the device");
});

test("without cookies or without storage the page still opens, and shows no one else's lessons", t => {
  const b = browser(t); b.open(); b.local.setItem(answer, "Lia");
  Object.defineProperty(globalThis, "document", { value: { get cookie() { return ""; }, set cookie(_: string) { /* Refused. */ } }, configurable: true, writable: true });
  assert.equal(b.open().saves, "ready"); assert.deepEqual(b.local.open(), {});
  Object.defineProperty(globalThis, "localStorage", { get() { throw Error("denied"); }, configurable: true });
  assert.deepEqual([b.open().saves, b.open().offer], ["ready", null]);
  // Storage that stopped accepting anything: a clear message, not the last person's lessons.
  const stuck = { ...disk(), length: 1, key: () => "yo.x", getItem: () => "Lia", setItem() { throw Error("full"); }, removeItem() { throw Error("full"); } };
  Object.defineProperty(globalThis, "localStorage", { value: stuck, configurable: true });
  assert.equal(b.open().saves, "full");
});

test("a question left unanswered is never put to someone else", () => {
  const d = visitor();
  settleLearningOwner(d, ANA); const offer = guestOffer(d, ANA, S1, NOW)!;
  settleLearningOwner(d, VISITOR); noteGuest(d, S1, NOW + MINUTE);
  settleLearningOwner(d, BEN); assert.equal(guestOffer(d, BEN, S1, NOW + MINUTE), null);
  assert.equal(addGuestLessons(d, BEN, offer, S1, NOW + MINUTE), false); assert.deepEqual(d.open(), {});
  settleLearningOwner(d, ANA); assert.equal(guestOffer(d, ANA, S1, NOW + MINUTE), offer, "Ana can still answer");
  assert.equal(addGuestLessons(d, ANA, offer, S1, NOW + 3 * 60 * MINUTE), false, "but not the next day");
  assert.equal(addGuestLessons(d, ANA, offer, S1, NOW + 2 * MINUTE), true); assert.deepEqual(d.open(), lia);
});

test("answers saved before this protection open for no one, whoever comes first, and are not deleted", () => {
  const old = { [answer]: "Scritto prima", [place]: at(3, "quiz") };
  for (const first of [VISITOR, ANA, BEN]) {
    const d = disk(Infinity, old);
    for (const person of [first, VISITOR, ANA, VISITOR, BEN, first]) {
      settleLearningOwner(d, person);
      if (person === VISITOR) noteGuest(d, S1, NOW);
      assert.deepEqual(d.open(), {}, first + " then " + person);
      assert.equal(guestOffer(d, person, S1, NOW), null);
    }
    for (const value of Object.values(old)) assert.ok(Object.values(d.all()).includes(value), "kept on the device");
    // They don't get in the way of a new visit either.
    settleLearningOwner(d, VISITOR); noteGuest(d, S2, NOW); d.setItem(answer, "Ciao"); settleLearningOwner(d, ANA);
    assert.equal(addGuestLessons(d, ANA, guestOffer(d, ANA, S2, NOW)!, S2, NOW), true); assert.deepEqual(d.open(), { [answer]: "Ciao" });
  }
});

test("an answer counts only for the account and the lessons it was given for", () => {
  const d = visitor(); settleLearningOwner(d, ANA);
  const offer = guestOffer(d, ANA, S1, NOW)!;
  settleLearningOwner(d, BEN);
  assert.equal(addGuestLessons(d, ANA, offer, S1, NOW), false, "Ben signed in from another tab meanwhile"); assert.deepEqual(d.open(), {});
  settleLearningOwner(d, VISITOR); d.setItem(answer, "Someone else wrote this"); settleLearningOwner(d, ANA);
  assert.equal(addGuestLessons(d, ANA, offer, S1, NOW), false, "the lessons changed after the question"); assert.deepEqual(d.open(), {});
  const tab = disk(); settleLearningOwner(tab, VISITOR); tab.setItem("yo.test-pass.x", "half done"); settleLearningOwner(tab, ANA);
  assert.deepEqual(tab.open(), {}); addGuestTab(tab, BEN); assert.deepEqual(tab.open(), {});
  addGuestTab(tab, ANA); assert.deepEqual(tab.open(), { "yo.test-pass.x": "half done" });
});

test("only looking at a page is not progress; anything written or finished is", () => {
  for (const [key, value] of [["yo.cinema.v1.x.seen", '{"seen":["a"]}'], ["yo:departure:v1:bologne", "seen"], ["yo.map-view.v2.it", "{}"], ["yo.course-session.v1.de.u01", '{"lessonId":"a","view":"write","solved":false,"typedResponses":{}}'],
    ["yo.onboarding-draft.v1.it", '{"token":"a","state":{"screen":"experience","answers":[],"interests":[],"customText":""}}'], ["yo.italian.interest-selection.v1.u01", '{"pinned":[null]}'],
    ["yopratiqo:german-course:beginner:v1", '{"version":1,"resetAt":0,"updatedAt":5,"activities":{},"answers":[],"resume":{"unitId":"u01"},"resumeUpdatedAt":5}'], ["yopratiqo:italian:yoppo-preferences:v1", "{}"]]) assert.equal(isProgress(key, value), false, key);
  for (const [key, value] of [[answer, "Ciao"], ["yo.course-session.v1.de.u01", '{"typedResponses":{"a":"Ich bin Lia"}}'], ["yo.onboarding-draft.v1.it", '{"state":{"customText":"Mein Job","answers":[]}}'], [place, at(0, "guide")], ["yopratiqo:german-course:beginner:v1", '{"version":1,"activities":{"a":{"done":true}}}'], ["yopratiqo:x:v1", "damaged{"],
    ["yopratiqo.public.bologne.1", '{"week":1,"log":{},"muted":false}']]) assert.equal(isProgress(key, value), true, key);
});

test("signing back in keeps whichever Montevideo save goes further, and never an older one", () => {
  const game = MONTEVIDEO.games + "x", old = JSON.stringify({ position: 2 }), far = JSON.stringify({ position: 6 });
  const trip = (n: number, s: number) => JSON.stringify({ visited: Array(n).fill(0), stamped: Array(s).fill(0) });
  for (const [key, less, more] of [[place, at(1, "quiz"), at(2, "guide")], [game, old, far], [MONTEVIDEO.arrival, '{"step":1}', '{"step":4}'], [MONTEVIDEO.trip, trip(1, 0), trip(1, 1)],
    ["yopratiqo.public.montevideo.1", '{"log":{"1-0":{"i":3}}}', '{"log":{"1-0":{"i":3},"1-1":{"i":1}}}']]) {
    assert.equal(joinSaves(key, less, more), more); assert.equal(joinSaves(key, more, less), more);
    assert.equal(joinSaves(key, more, "damaged{"), more); assert.equal(joinSaves(key, "damaged{", less), less);
  }
  const d = disk();
  settleLearningOwner(d, ANA); d.setItem(place, at(2, "guide")); d.setItem(answer, "Ana");
  settleLearningOwner(d, VISITOR); noteGuest(d, S1, NOW); d.setItem(place, at(4, "done")); d.setItem(answer, "visitor"); d.setItem(german, "neu");
  settleLearningOwner(d, ANA);
  assert.deepEqual(d.open(), { [place]: at(2, "guide"), [answer]: "Ana" });
  addGuestLessons(d, ANA, guestOffer(d, ANA, S1, NOW)!, S1, NOW);
  assert.deepEqual(d.open(), { [place]: at(4, "done"), [answer]: "Ana", [german]: "neu" });
  for (const kept of ["visitor", at(2, "guide")]) assert.ok(Object.values(d.all()).includes(kept), "the other copy is kept aside, not deleted");
  settleLearningOwner(d, BEN);
  assert.deepEqual(d.open(), {});
});

/** The published Montevideo voyage's own check of a save, on its real lessons: a save it refuses would not open. */
function voyageRules() {
  const window: { weekData?: { weeks: unknown[]; sessions: unknown[][] }; yoJourney?: { validate(save: unknown, weeks: unknown[], session: (week: number, day: number) => unknown[]): unknown } } = {};
  for (const file of ["montevideo/week.js", "journey.js"]) runInNewContext(readFileSync("public/voyages/" + file, "utf8"), { window });
  const { weekData, yoJourney } = window, session = (_week: number, day: number) => weekData!.sessions[day];
  // The rules run apart from this file, so what they check has to be made there too.
  const validate = (save: unknown, weeks: unknown[], lessons: typeof session) => { yoJourney!.validate(runInNewContext("(" + JSON.stringify(save) + ")"), weeks, lessons); return save; };
  return { validate, weeks: weekData!.weeks, session };
}
test("a stamp earned without an account survives a yes, when both had already finished the five days", () => {
  const { validate, weeks, session } = voyageRules(), KEY = "yopratiqo.public.montevideo.1";
  type Save = { week: number; muted: boolean; log: Record<string, { i: number; done: boolean; text: Record<string, string> }>; seals: Record<string, number>; tests: Record<string, unknown>; cards: Record<string, { due: number; box: number }> };
  /** A real save: `days` finished in week 1, signed by whoever wrote it. */
  const voyage = (name: string, days: number[], more: Partial<Save> = {}, steps = Infinity): string => JSON.stringify(validate({ week: 1, muted: false, tests: {}, cards: {}, seals: {},
    log: Object.fromEntries(days.map(j => { const length = session(1, j).length, i = Math.min(length, steps); return ["1-" + j, { i, done: i === length, missed: [], notes: {}, help: {}, text: { 0: name + " " + j } }]; })), ...more }, weeks, session));
  const all = [0, 1, 2, 3, 4], opened = (d: Disk) => validate(JSON.parse(d.getItem(KEY)!), weeks, session) as Save;
  /** Ana's save on the device, then a visit's, then Ana signs in and answers. */
  const answered = (ana: string, visit: string, yes = true) => {
    const d = disk(); settleLearningOwner(d, ANA); d.setItem(KEY, ana); settleLearningOwner(d, VISITOR); noteGuest(d, S1, NOW); d.setItem(KEY, visit); settleLearningOwner(d, ANA);
    if (yes) assert.ok(addGuestLessons(d, ANA, guestOffer(d, ANA, S1, NOW)!, S1, NOW)); else declineGuest(d, ANA, NOW);
    return d;
  };
  const five = voyage("Ana", all), stamped = voyage("visitor", all, { seals: { 1: 1700 } });
  let d = answered(five, stamped);
  assert.deepEqual(opened(d).seals, { 1: 1700 }, "the stamp is Ana's now");
  assert.equal(opened(d).log["1-2"].text[0], "Ana 2", "her own messages stay");
  for (const copy of [five, stamped]) assert.ok(Object.values(d.all()).includes(copy), "both saves are kept as they were");
  // Whichever side has the stamp, it stays, with its first date. A no brings nothing.
  assert.deepEqual(opened(answered(stamped, five)).seals, { 1: 1700 });
  assert.deepEqual(opened(answered(stamped, voyage("visitor", all, { seals: { 1: 9 } }))).seals, { 1: 1700 });
  d = answered(five, stamped, false); assert.equal(d.getItem(KEY), five); assert.deepEqual(opened(d).seals, {});
  // Nothing new: the save is not rewritten.
  assert.equal(answered(stamped, five).getItem(KEY), stamped);

  // Days done by both add up, day by day, and stamps never appear alone.
  const mixed = opened(answered(voyage("Ana", [0, 1, 2]), voyage("visitor", [0, 3, 4], { cards: { mate: { due: 5, box: 1 } } })));
  assert.deepEqual(all.map(j => mixed.log["1-" + j].text[0]), ["Ana 0", "Ana 1", "Ana 2", "visitor 3", "visitor 4"]); assert.deepEqual(mixed.seals, {}); assert.equal(mixed.cards.mate.box, 1);
  assert.equal(opened(answered(voyage("Ana", [0], {}, 2), voyage("visitor", [0]))).log["1-0"].text[0], "visitor 0", "the day that goes further");
  const quiz = (i: number) => ({ tests: { 1: { i, errors: [], notes: {}, text: {}, help: {}, missed: [], done: false } } });
  assert.equal((opened(answered(voyage("Ana", all, quiz(2)), voyage("visitor", all, quiz(4)))).tests[1] as { i: number }).i, 4);
  assert.deepEqual(opened(answered(stamped, voyage("visitor", all, quiz(4)))).tests, {}, "a stamp already earned needs no quiz");

  // The tab closes at any moment: the next page finds the stamp all the same.
  for (let after = 0; after < 12; after++) {
    const d = disk(); settleLearningOwner(d, ANA); d.setItem(KEY, five); settleLearningOwner(d, VISITOR); noteGuest(d, S1, NOW); d.setItem(KEY, stamped); settleLearningOwner(d, ANA);
    let left = after; const step = () => { if (left-- <= 0) throw Error("tab closed"); };
    const stop: Disk = { get length() { return d.length; }, key: d.key, getItem: d.getItem, removeItem(k) { step(); d.removeItem(k); }, setItem(k, v) { step(); d.setItem(k, v); } };
    const offer = guestOffer(d, ANA, S1, NOW)!; try { addGuestLessons(stop, ANA, offer, S1, NOW); } catch { /* The tab was closed here. */ }
    const again = guestOffer(d, ANA, S1, NOW); if (again) addGuestLessons(d, ANA, again, S1, NOW);
    assert.deepEqual(opened(d).seals, { 1: 1700 }, "closed after " + after);
  }
});

test("an interrupted change is completed, and a full device never opens someone else's lessons", () => {
  const d = disk();
  settleLearningOwner(d, ANA);
  for (let i = 0; i < 6; i++) d.setItem("yo.test." + i, "ana " + i);
  let left = 7; const step = () => { if (left-- <= 0) throw Error("tab closed"); };
  const stop: Disk = { get length() { return d.length; }, key: d.key, getItem: d.getItem,
    removeItem(k) { step(); d.removeItem(k); }, setItem(k, v) { step(); d.setItem(k, v); } };
  try { settleLearningOwner(stop, BEN); } catch { /* The tab was closed here. */ }
  settleLearningOwner(d, BEN); assert.deepEqual(d.open(), {});
  settleLearningOwner(d, ANA); assert.equal(Object.keys(d.open()).length, 6);

  const tight = disk(5000);
  settleLearningOwner(tight, ANA); tight.setItem(answer, "A".repeat(4500));
  assert.equal(settleLearningOwner(tight, BEN), "ready", "room is made by freeing the old name first");
  assert.deepEqual(tight.open(), {});
  const full = disk(4600);
  settleLearningOwner(full, ANA); full.setItem(answer, "A".repeat(4500));
  assert.equal(settleLearningOwner(full, BEN), "full");
  assert.equal(full.getItem(OWNER_KEY), ANA); assert.equal(full.getItem(answer)?.length, 4500, "nothing lost");
});

test("comfort settings stay on the device; saves already labelled with an account are left alone", () => {
  const kept = { "yopratiqo.audio.muted": "false", "yo.read-instead-of-listen.v1": "1", ["yo.srs.pending.v1." + ANA + ".x"]: "{}", "sb-x-auth-token": "s", "pratiqo:teacher-setup:1": "course" };
  const d = disk(Infinity, kept);
  settleLearningOwner(d, ANA); settleLearningOwner(d, VISITOR); settleLearningOwner(d, BEN);
  assert.deepEqual(d.all(), { ...kept, [OWNER_KEY]: BEN });
  const tab = disk(Infinity, { other: "1" });
  settleLearningOwner(tab, ANA); tab.setItem("yo.cinema.playback.v1.a", "3"); settleLearningOwner(tab, BEN);
  assert.equal(tab.getItem("yo.cinema.playback.v1.a"), null); assert.equal(tab.getItem("other"), "1");
});

test("the sign-in cookie names the person, whole or in pieces", () => {
  const url = "https://project.supabase.co", b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const cookie = (claims: object) => "base64-" + b64({ access_token: ["h", b64(claims), "s"].join("."), user: { user_metadata: { full_name: "Zoé Ñandú" } } });
  const whole = cookie({ sub: ANA });
  assert.equal(signedInOwner("a=1; sb-project-auth-token=" + whole, url), ANA);
  assert.equal(signedInOwner(`sb-project-auth-token.1=${whole.slice(60)}; sb-project-auth-token.0=${whole.slice(0, 60)}`, url), ANA);
  assert.equal(signedInOwner("sb-project-auth-token=" + cookie({ sub: ANA, is_anonymous: true }), url), VISITOR);
  for (const out of ["", "a=1", "sb-project-auth-token-code-verifier=x", "sb-other-auth-token=" + whole]) assert.equal(signedInOwner(out, url), VISITOR, out);
  assert.equal(signedInOwner("a=1; sb-project-auth-token=" + whole), ANA, "standalone pages don't know the address");
  assert.equal(signedInOwner("sb-project-auth-token-code-verifier=x"), VISITOR);
  for (const bad of ["base64-xx", "null", "%7B%7D", cookie({}), cookie({ sub: "../x" })]) assert.equal(signedInOwner("sb-project-auth-token=" + bad, url), null, bad);
});

test("the guard covers every YoPratiqo page and every name the courses save under", () => {
  assert.match(readFileSync("app/yo/layout.tsx", "utf8"), /<LearningOwner>\{children\}<\/LearningOwner>/);
  assert.deepEqual(NOTEBOOK_PHASES, phases);
  assert.equal(MONTEVIDEO.arrival, arrivalKey); assert.equal(MONTEVIDEO.trip, TRIP_STORAGE_KEY); assert.equal(MONTEVIDEO.games, tapProgressKey(""));
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);
  const saved = [...files("components/yo"), ...files("lib/yo")].filter(file => !/learningOwner|LearningOwner/.test(file)).flatMap(file => {
    const text = readFileSync(file, "utf8");
    return [...text.matchAll(/\b\w*(?:_KEY|Key|KEY|key|PREFIX|prefix|NAMESPACE|bookmark)\b\s*=[^;\n]*?["'`]([\w-]+[.:][\w.:-]*v\d[\w.:-]*)/g)].map(m => [file, m[1]] as const);
  });
  assert.ok(saved.length > 25, "names found: " + saved.length);
  const strays = saved.filter(([, name]) => !/^(?:yo|yopratiqo)[.:]/.test(name));
  assert.deepEqual(strays, [], "a new save must start with yo. or yopratiqo so it stays with its owner");
});

test("the standalone voyages run the same rules, before they read a lesson", async () => {
  assert.equal(readFileSync(target, "utf8").replaceAll("\r\n", "\n"), await learningOwnerScript(), "run: node scripts/build-learning-owner.mjs");
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : /\.(?:js|html)$/.test(e.name) ? [join(dir, e.name).replaceAll("\\", "/")] : []);
  const saving = files("public").filter(file => /(?:local|session)Storage/.test(readFileSync(file, "utf8")));
  assert.deepEqual(saving.sort(), ["public/companion/travel/departures/player.js", "public/voyages/bologne/voyage.js", target, "public/voyages/montevideo/voyage.js"].sort(), "a new standalone page that saves lessons needs owner.js");
  for (const city of ["bologne", "montevideo"]) {
    const page = readFileSync(`public/voyages/${city}/index.html`, "utf8"), code = readFileSync(`public/voyages/${city}/voyage.js`, "utf8");
    assert.ok(page.indexOf("../owner.js") > 0 && page.indexOf("../owner.js") < page.indexOf('src="voyage.js"'));
    assert.match(code, new RegExp(`yopratiqo\\.public\\.${city}\\.1`)); assert.match("yopratiqo.public." + city + ".1", VOYAGE);
    assert.match(code, /if\(!replay\)window\.dispatchEvent\(new Event\('yo-mission-done'\)\)/, "a finished day may bring Yoppo's offer");
    assert.equal(code.match(/localStorage\./g)?.length, code.match(/yoLearner\?\.check\(\);localStorage|yoLearner\?\.check\(\);return localStorage/g)?.length, "every read and save checks the person");
  }
  assert.deepEqual(QUESTION.fr.question, ["Continuer ton apprentissage?", "Tu as commencé un parcours sur cet appareil. Veux-tu l’ajouter à ton compte?", "Ajouter ma progression", "Continuer sans importer"]);
});
