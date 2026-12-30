import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { addGuestLessons, addGuestTab, declineGuest, furtherSave, guestCookie, guestOffer, guestSession, isPersonalSave, isProgress, MONTEVIDEO, noteGuest, NOTEBOOK_PHASES,
  OWNER_KEY, QUESTION, settleLearningOwner, signedInOwner, VISITOR, VOYAGE, type Disk } from "../../lib/yo/learningOwner";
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

test("after a no, the lessons stay the child's: no account can take them, now or later", () => {
  const d = visitor();
  settleLearningOwner(d, ANA);
  assert.ok(guestOffer(d, ANA, S1, NOW));
  declineGuest(d, ANA);
  d.setItem(german, "Ana");
  // The same browser session, a new one, more lessons, and another account.
  let session = S1;
  for (const minutes of [1, 2, 3]) {
    const now = NOW + minutes * MINUTE;
    for (const account of [ANA, BEN]) {
      settleLearningOwner(d, account);
      assert.equal(guestOffer(d, account, session, now), null, account);
      assert.equal(addGuestLessons(d, account, "any mark", session, now), false);
      assert.deepEqual(d.open(), account === ANA ? { [german]: "Ana" } : {});
    }
    settleLearningOwner(d, VISITOR); noteGuest(d, session, now);
    assert.equal(d.open()[answer], lia[answer], "signed out: the child continues");
    d.setItem(place, at(minutes, "quiz"));
    session = S2;
  }
});

test("lessons are offered only during the visit they were made in; later they stay closed for every account", () => {
  const offered = (session: string, now: number, d = visitor()) => [ANA, BEN].map(account => { settleLearningOwner(d, account); return !!guestOffer(d, account, session, now); });
  assert.deepEqual(offered(S1, NOW + 119 * MINUTE), [true, false], "and only to the first account that signs in");
  const none = [false, false];
  assert.deepEqual(offered(S1, NOW + 120 * MINUTE), none, "two hours later");
  assert.deepEqual(offered(S1, NOW - MINUTE), none, "the clock moved");
  assert.deepEqual(offered("", NOW), none, "the browser was closed");
  assert.deepEqual(offered(S2, NOW), none, "another browser session");
  // Opening the page again, or doing more, doesn't make old lessons claimable.
  for (const [session, now] of [[S1, NOW + 121 * MINUTE], [S2, NOW + MINUTE], [S1, NOW - MINUTE]] as const) {
    const d = visitor(); noteGuest(d, session, now); d.setItem(place, at(4, "quiz")); noteGuest(d, session, now + MINUTE);
    assert.deepEqual(offered(session, now + 2 * MINUTE, d), none);
    settleLearningOwner(d, VISITOR); assert.equal(d.open()[answer], lia[answer], "still there for the visitor");
  }
  // A long visit counts from the last page opened.
  const long = visitor(); noteGuest(long, S1, NOW + 100 * MINUTE); assert.deepEqual(offered(S1, NOW + 200 * MINUTE, long), [true, false]);
  // Someone who only looked around has not begun anything: the next session is a fresh one.
  const looked = disk(); settleLearningOwner(looked, VISITOR); noteGuest(looked, S1, NOW); looked.setItem("yo:departure:v1:bologne", "seen");
  noteGuest(looked, S2, NOW); looked.setItem(answer, "Ciao");
  assert.deepEqual(offered(S2, NOW, looked), [true, false]);
  assert.equal(guestSession("a=1; " + guestCookie(S1, true).split(";")[0] + "; b=2"), S1);
  assert.doesNotMatch(guestCookie(S1, true), /Max-Age|Expires/i, "gone when the browser closes");
  assert.match(guestCookie("", false), /Max-Age=0/);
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
    assert.equal(furtherSave(key, less, more), more); assert.equal(furtherSave(key, more, less), more);
    assert.equal(furtherSave(key, more, "damaged{"), more); assert.equal(furtherSave(key, "damaged{", less), less);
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
    assert.equal(code.match(/localStorage\./g)?.length, code.match(/yoLearner\?\.check\(\);localStorage|yoLearner\?\.check\(\);return localStorage/g)?.length, "every read and save checks the person");
  }
  assert.deepEqual(QUESTION.fr.question, ["Continuer ton apprentissage?", "Tu as commencé un parcours sur cet appareil. Veux-tu l’ajouter à ton compte?", "Ajouter ma progression", "Continuer sans importer"]);
});
