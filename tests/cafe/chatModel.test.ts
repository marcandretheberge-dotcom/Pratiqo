/** Conversation rules that need no page: grouping, dates, delivery, reactions, first words. */
import assert from "node:assert/strict";
import { buildThread, dateLine, helloStarters, isEmojiOnly, shortAgo, unsettled, withMyReaction, type OutgoingMessage } from "@/components/cafe/community/chatModel";
import type { CafeChatMessage, CafeMember } from "@/lib/cafe/communityTypes";

const member = (id: string): CafeMember => ({ id, displayName: id, nativeLanguages: ["fr"], learningLanguages: ["es"] });
const me = member("me"), ana = member("ana");
const at = (minutes: number) => new Date(2026, 11, 29, 14, minutes).toISOString();
const message = (id: string, sender: CafeMember, minutes: number, body = id): CafeChatMessage => ({ id, roomId: "room", sender, body, createdAt: at(minutes) });
const outgoing = (id: string, body: string, known: string[] = [], minutes = 0): OutgoingMessage => ({ id, roomId: "room", body, createdAt: at(minutes), known: new Set(known), status: "sending" });

// Groups: same person within five minutes. Date lines: first message, an hour of silence, a new day.
const thread = buildThread([message("a", ana, 0), message("b", ana, 2), message("c", ana, 9), message("d", me, 10), message("e", me, 75)], [outgoing("f", "f", [], 76)], me);
assert.deepEqual(thread.map(entry => [entry.key, entry.first, entry.last, entry.separator, entry.own]), [
  ["a", true, false, true, false], ["b", false, true, false, false], ["c", true, true, false, false],
  ["d", true, true, false, true], ["e", true, false, true, true], ["f", false, true, false, true],
]);
assert.equal(thread.at(-1)!.pending?.id, "f");
const midnight = buildThread([{ ...message("x", me, 0), createdAt: new Date(2026, 11, 28, 23, 58).toISOString() }, { ...message("y", me, 0), createdAt: new Date(2026, 11, 29, 0, 1).toISOString() }], [], me);
assert.equal(midnight[1].separator, true, "a new day starts a new date line, even three minutes later");

// One server message settles one outgoing message: "ok" twice needs two of them.
const twice = [outgoing("1", "ok", ["old"]), outgoing("2", "ok", ["old"])];
assert.deepEqual(unsettled(twice, [message("old", me, 0, "ok")], "me").map(item => item.id), ["1", "2"], "an older identical message settles nothing");
assert.deepEqual(unsettled(twice, [message("old", me, 0, "ok"), message("new", me, 1, "ok")], "me").map(item => item.id), ["2"]);
assert.deepEqual(unsettled(twice, [message("n1", me, 1, "ok"), message("n2", me, 1, "ok")], "me"), []);
assert.equal(unsettled([outgoing("1", "ok")], [message("theirs", ana, 1, "ok")], "me").length, 1, "someone else's message is not mine");

// A reaction is a choice: changing it moves the count, removing the last one removes the bubble.
assert.deepEqual(withMyReaction([], "love"), [{ reaction: "love", count: 1, mine: true }]);
assert.deepEqual(withMyReaction([{ reaction: "love", count: 2, mine: true }], "like"), [{ reaction: "love", count: 1, mine: false }, { reaction: "like", count: 1, mine: true }]);
assert.deepEqual(withMyReaction([{ reaction: "love", count: 1, mine: false }], "love"), [{ reaction: "love", count: 2, mine: true }]);
assert.deepEqual(withMyReaction([{ reaction: "love", count: 1, mine: true }], null), []);

const now = Date.parse(at(30));
assert.equal(shortAgo(at(31), now, "en"), "now", "a clock a minute ahead never shows the future");
assert.deepEqual([shortAgo(at(18), now, "fr"), shortAgo(new Date(now - 3 * 3_600_000).toISOString(), now, "fr")], ["12 min", "3 h"]);
assert.match(dateLine(at(0), now, "fr"), /^Aujourd’hui, 14/); assert.match(dateLine(new Date(2026, 11, 28, 9, 5).toISOString(), now, "es"), /^Ayer, /);
assert.match(dateLine(new Date(2025, 0, 3, 9, 5).toISOString(), now, "en"), /2025/);

assert.ok(isEmojiOnly("👍🏽") && isEmojiOnly("😂 😂") && isEmojiOnly("👩‍💻"));
assert.ok(!isEmojiOnly("ok 👍") && !isEmojiOnly("123") && !isEmojiOnly("😂😂😂😂"));
assert.deepEqual(helloStarters(["pt-BR", "pt", "cmn", "xx", "fr", "en"]).map(item => item.language), ["pt", "zh", "fr"], "known languages, each once, three at most");
console.log("PASS chat rules: groups, dates, one-to-one delivery, reactions, starters");
