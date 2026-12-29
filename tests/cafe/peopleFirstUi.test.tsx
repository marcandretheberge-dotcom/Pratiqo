import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as React from "react";
const require = createRequire(`${process.cwd()}/package.json`);
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://cafe.example.test/cafe", pretendToBeVisual: true });
for (const [key, value] of Object.entries({ window: dom.window, self: dom.window, document: dom.window.document, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true })) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}
require.extensions[".css"] = module => { module.exports = {}; };
const { CafeCommunityApp } = require("@/components/cafe/community/CafeCommunityApp") as typeof import("@/components/cafe/community/CafeCommunityApp");
const { createPeopleDemoTransport } = require("@/components/cafe/community/CafePeopleDemo") as typeof import("@/components/cafe/community/CafePeopleDemo");
const { render, fireEvent, act, cleanup, within } = require("@testing-library/react") as typeof import("@testing-library/react");
type CafeCommunityTransport = import("@/lib/cafe/communityClient").CafeCommunityTransport;
const identity = { userId: "00000000-0000-4000-8000-000000000001", accessToken: "local-fixture" };
async function flush() { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); }

async function main() {
  const demo = createPeopleDemoTransport();
  const view = render(<CafeCommunityApp identity={identity} locale="en" transport={demo.transport} peopleEnabled videoEnabled={false} />);
  await flush();
  assert.ok(view.getByRole("heading", { name: "Language partners" }));
  const initialCards = view.getAllByRole("article");
  assert.ok(within(initialCards[0]).getByText("Online"));
  assert.ok(within(initialCards[0]).getByRole("button", { name: "Accept" }), "someone waiting for an answer comes first");
  assert.ok(within(initialCards[1]).getByText("You can help each other"), "then people online who can help each other");
  assert.ok(within(initialCards.find(card => card.textContent?.includes("Riku"))!).getByText("You can help each other"));
  assert.ok(view.getByText("Bonjour Alex ! Je pratique le français. On fait connaissance ?"), "the introduction is visible before accepting");
  assert.equal(within(view.getByLabelText("Language", { exact: true })).getAllByRole("option").length, 7, "only represented languages plus the all-languages option are shown");
  assert.equal(view.queryByRole("button", { name: /^Enter$/ }), null, "returning members skip repeated onboarding");
  fireEvent.change(view.getByLabelText("Language", { exact: true }), { target: { value: "ja" } });
  assert.equal(view.getAllByRole("article").length, 2);
  fireEvent.click(view.getByLabelText("Online now"));
  assert.equal(view.getAllByRole("article").length, 1, "offline people are never shown as online");
  fireEvent.click(view.getByLabelText("Online now"));
  const riku = view.getAllByRole("article").find(item => item.textContent?.includes("Riku"))!;
  fireEvent.click(within(riku).getByRole("button", { name: "Say hello" }));
  const hello = within(view.getByRole("dialog", { name: "Say hello to Riku · démo" }));
  const note = hello.getByLabelText("A note to say hello") as HTMLTextAreaElement;
  fireEvent.click(hello.getByRole("button", { name: /はじめまして/ }));
  assert.match(note.value, /^はじめまして/, "a suggestion fills the box and sends nothing");
  fireEvent.change(note, { target: { value: "Hello Riku, can we practise Japanese?" } });
  demo.failNext();
  fireEvent.click(hello.getByRole("button", { name: "Send request" })); await flush();
  assert.equal(note.value, "Hello Riku, can we practise Japanese?", "failed saves retain the introduction");
  assert.ok(hello.getByRole("alert"));
  fireEvent.click(view.getByRole("button", { name: "Refresh" })); await flush();
  fireEvent.click(hello.getByRole("button", { name: "Send request" })); await flush();
  assert.equal(view.queryByRole("dialog"), null);
  assert.ok(within(riku).getByText("Request sent"));
  assert.equal(within(riku).queryByRole("button", { name: /^Message$/ }), null, "unaccepted invitations cannot open private messaging");
  fireEvent.click(view.getByRole("button", { name: /^Messages/ })); await flush();
  fireEvent.click(view.getByRole("button", { name: /^Accept$/ })); await flush();
  fireEvent.click(view.getByRole("button", { name: /^Message Maya/ })); await flush();
  assert.ok(view.getByText("Private conversation"));
  assert.equal(view.queryByRole("button", { name: "Close the room" }), null);
  assert.equal(view.queryByRole("button", { name: "Invite to a call" }), null);
  fireEvent.change(view.getByLabelText("Your message"), { target: { value: "Bonjour Maya !" } });
  fireEvent.click(view.getByRole("button", { name: /^Send$/ })); await flush();
  assert.equal(within(view.getByRole("log")).getAllByText("Bonjour Maya !").length, 1);
  fireEvent.click(view.getByRole("button", { name: "Back to messages" })); await flush();
  fireEvent.click(view.getByRole("button", { name: /^Message Maya/ })); await flush();
  assert.ok(within(view.getByRole("log")).getByText("Bonjour Maya !"), "reopening resumes the conversation");
  fireEvent.click(view.getByRole("button", { name: "Back to messages" })); await flush();
  fireEvent.click(view.getByRole("button", { name: /^People$/ })); await flush();
  fireEvent.click(view.getByRole("button", { name: "See the tables" })); await flush();
  assert.ok(view.getByRole("button", { name: "Join the chat" }), "public rooms still work");
  fireEvent.click(view.getByRole("button", { name: "Join the chat" })); await flush();
  assert.ok(view.getByRole("button", { name: "Leave the room" }));
  fireEvent.click(view.getByRole("button", { name: "Leave the room" })); await flush();
  fireEvent.click(view.getByRole("button", { name: /My profile/ })); await flush();
  assert.ok(view.getByLabelText("Café photo"));
  fireEvent.click(view.getByRole("button", { name: /^Edit$/ })); await flush();
  assert.equal((view.getByRole("checkbox", { name: /Remain visible/ }) as HTMLInputElement).checked, false);
  console.log("PASS people-first UI: language/presence filters, request/retry, recipient acceptance, private messages, reopen, existing rooms, opt-in and photo control");
}
async function limitedDirectoryAndEmptyState() {
  const demo = createPeopleDemoTransport();
  let showPeople = true;
  const transport: CafeCommunityTransport = { ...demo.transport, async snapshot(...args) {
    const snapshot = await demo.transport.snapshot(...args);
    if (!snapshot.ok) return snapshot;
    const extra = Array.from({ length: 12 }, (_, i) => ({
      id: `90000000-0000-4000-8000-0000000000${10 + i}`, displayName: `Guest ${i}`, nativeLanguages: ["en"], learningLanguages: ["fr"], online: false, roomId: null,
    }));
    return { ...snapshot, people: showPeople ? [...snapshot.people, ...extra] : [], friends: [] };
  } };
  const view = render(<CafeCommunityApp identity={identity} locale="en" transport={transport} peopleEnabled />);
  await flush();
  assert.equal(view.getAllByRole("article").length, 12, "twelve people at first");
  fireEvent.click(view.getByRole("button", { name: "Show more people" }));
  assert.equal(view.getAllByRole("article").length, 17);
  assert.equal(view.queryByRole("button", { name: "Show more people" }), null);
  fireEvent.change(view.getByLabelText("Search by name"), { target: { value: "ines" } });
  assert.equal(view.getAllByRole("article").length, 1, "accents do not matter in a search");
  fireEvent.change(view.getByLabelText("Search by name"), { target: { value: "" } });
  assert.equal(view.getAllByRole("article").length, 17, "clearing the search returns to the list as it was");
  fireEvent.change(view.getByLabelText("Language", { exact: true }), { target: { value: "ja" } });
  assert.equal(view.getAllByRole("article").length, 2, "only people who speak or learn the language");
  showPeople = false;
  await act(async () => { document.dispatchEvent(new window.Event("visibilitychange")); });
  await flush();
  fireEvent.click(view.getByRole("button", { name: "Clear filters" }));
  assert.ok(view.getByText("No one to show right now."));
  assert.equal(view.queryByText("0 people online"), null);
  assert.ok(view.getByRole("button", { name: "See the tables" }));
  console.log("PASS meeting lobby: bounded directory, reset filters, honest empty state");
}
const direct = (list: HTMLElement) => Array.from(list.children) as HTMLElement[];

/** Unread, seen, reactions, drafts, and the parts of the page the iPhone app looks for. */
async function livingConversation() {
  const demo = createPeopleDemoTransport({ history: true });
  const commands: import("@/lib/cafe/communityTypes").CafeCommunityCommand[] = [];
  let hold: Promise<void> | null = null;
  const transport: CafeCommunityTransport = { ...demo.transport, async command(...args) { commands.push(args[1]); if (args[1].action === "message.react" && hold) await hold; return demo.transport.command(...args); } };
  document.title = "Café des langues";
  const view = render(<CafeCommunityApp identity={identity} locale="en" transport={transport} peopleEnabled />);
  await flush();
  const nav = view.getByRole("navigation", { name: "Inside the Café" });
  assert.equal(nav.closest("main[data-cafe-screen]>header")?.tagName, "HEADER", "the app hides the header, tabs included");
  assert.deepEqual(direct(nav).map(item => item.tagName), ["BUTTON", "BUTTON", "BUTTON"]);
  assert.deepEqual(direct(nav).map(item => item.getAttribute("aria-current")), ["page", null, null]);
  const badge = () => direct(direct(nav)[1]).filter(item => item.tagName === "SPAN").map(item => item.textContent);
  assert.deepEqual(badge(), ["2"], "one request and one conversation with something new");
  assert.equal(document.title, "(2) Café des langues");
  const mine = Array.from(view.container.querySelectorAll<HTMLButtonElement>('button[type="button"]')).filter(item => item.textContent?.trim() === "My profile");
  assert.equal(mine.length, 1, "the app opens the profile by the exact words of its button");

  fireEvent.click(direct(nav)[1]); await flush();
  const inbox = view.getByRole("region", { name: "My conversations" });
  const accepted = Array.from(inbox.querySelectorAll("article")).filter(item => Array.from(item.querySelectorAll("button")).some(button => button.textContent?.trim() === "Message"));
  assert.equal(accepted.length, 2, "the app recognises a conversation by its button reading exactly Message");
  const lina = accepted.find(item => item.textContent?.includes("Lina"))!;
  assert.ok(within(lina).getByText("Je n’ai pas tout compris, mais j’ai adoré."));
  assert.match(lina.textContent!, /2 new messages/);
  assert.equal(commands.filter(command => command.action === "conversation.read").length, 0, "seeing the list is not reading");

  fireEvent.click(within(lina).getByRole("button", { name: /^Message Lina/ })); await flush(); await flush();
  assert.equal(commands.filter(command => command.action === "conversation.read").length, 1, "opening marks it read once");
  assert.deepEqual(badge(), ["1"]); assert.equal(document.title, "(1) Café des langues");

  const box = view.getByLabelText("Your message") as HTMLTextAreaElement;
  fireEvent.change(box, { target: { value: "こんにちは" } });
  fireEvent.keyDown(box, { key: "Enter", isComposing: true });
  fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
  assert.equal(commands.filter(command => command.action === "message.send").length, 0, "Enter while choosing Japanese characters, or with Shift, never sends");
  fireEvent.keyDown(box, { key: "Enter" });
  fireEvent.change(box, { target: { value: "Deux" } }); fireEvent.keyDown(box, { key: "Enter" });
  await flush(); await flush(); await flush();
  assert.deepEqual(commands.flatMap(command => command.action === "message.send" ? [command.body] : []), ["こんにちは", "Deux"], "quick messages leave in order");
  assert.ok(view.getByText("Sent")); assert.equal(view.queryByText("Seen"), null);
  const reread = async () => { await act(async () => { document.dispatchEvent(new window.Event("visibilitychange")); }); await flush(); await flush(); };
  demo.peerReads(); await reread();
  assert.ok(view.getByText("Seen"));

  let release!: () => void; hold = new Promise(resolve => { release = resolve; });
  fireEvent.click(view.getAllByRole("button", { name: "React to the message from Lina · démo" }).at(-1)!);
  fireEvent.click(view.getByRole("menuitem", { name: "Love" }));
  const hearts = () => view.queryAllByRole("button", { name: "Love, 1", pressed: true }).length;
  assert.equal(hearts(), 2, "my reaction shows before the server answers");
  release(); hold = null; await flush(); await flush();
  assert.equal(hearts(), 2);
  fireEvent.click(view.getAllByRole("button", { name: "Love, 1", pressed: true }).at(-1)!); await flush(); await flush();
  assert.equal(hearts(), 1, "a second press takes it back");

  fireEvent.change(view.getByLabelText("Your message"), { target: { value: "À finir plus tard" } });
  fireEvent.click(view.getByRole("button", { name: /^Message Sam/ })); await flush(); await flush();
  assert.equal((view.getByLabelText("Your message") as HTMLTextAreaElement).value, "");
  fireEvent.click(view.getByRole("button", { name: /^Message Lina/ })); await flush(); await flush();
  assert.equal((view.getByLabelText("Your message") as HTMLTextAreaElement).value, "À finir plus tard", "each conversation keeps its draft");
  console.log("PASS living conversation: unread, read mark, seen, order, Japanese input, reactions, drafts, iPhone app anchors");
}

/** Reading a private message must not cost my seat at a table. */
async function tableSeatSurvivesPrivateMessages() {
  const demo = createPeopleDemoTransport({ history: true });
  const beats: Array<string | null> = [];
  const transport: CafeCommunityTransport = { ...demo.transport, async command(...args) { if (args[1].action === "presence.heartbeat") beats.push(args[1].roomId ?? null); return demo.transport.command(...args); } };
  const view = render(<CafeCommunityApp identity={identity} locale="en" transport={transport} peopleEnabled />);
  await flush();
  fireEvent.click(view.getByRole("button", { name: /^Rooms$/ })); await flush();
  fireEvent.click(view.getByRole("button", { name: "Join the chat" })); await flush();
  assert.ok(view.getByRole("button", { name: "Leave the room" }));
  fireEvent.click(view.getByRole("button", { name: "Back to the rooms" })); await flush();
  assert.match(view.getByText(/You are still at the table/).textContent!, /petits plaisirs/);
  fireEvent.click(view.getByRole("button", { name: /^Messages/ })); await flush();
  fireEvent.click(view.getByRole("button", { name: /^Message Sam/ })); await flush(); await flush();
  assert.ok(view.getByText("Private conversation")); assert.ok(view.getByText(/You are still at the table/));
  await act(async () => { document.dispatchEvent(new window.Event("visibilitychange")); }); await flush(); await flush();
  assert.equal(beats.at(-1), "10000000-0000-4000-8000-000000000001", "my presence stays at the table");
  fireEvent.click(view.getByRole("button", { name: "Go back" })); await flush(); await flush();
  fireEvent.click(view.getByRole("button", { name: "Leave the room" })); await flush(); await flush();
  assert.equal(view.queryByText(/You are still at the table/), null);
  console.log("PASS table seat: kept while reading private messages, given back on leaving");
}

/** Before the database update the server sends none of the new fields: nothing new may show or be sent. */
async function olderDatabaseShowsNoNewFeature() {
  const demo = createPeopleDemoTransport({ history: true });
  const sent: string[] = [];
  const transport: CafeCommunityTransport = { ...demo.transport,
    async snapshot(...args) {
      const result = await demo.transport.snapshot(...args); if (!result.ok) return result;
      if (result.room) { delete result.room.peerReadAt; for (const message of result.room.messages) delete message.reactions; }
      for (const friend of result.friends ?? []) { delete friend.unread; delete friend.lastMessage; }
      return result;
    },
    async command(...args) { sent.push(args[1].action); return demo.transport.command(...args); },
  };
  const view = render(<CafeCommunityApp identity={identity} locale="en" transport={transport} peopleEnabled />);
  await flush();
  fireEvent.click(view.getByRole("button", { name: /^Messages/ })); await flush();
  fireEvent.click(view.getByRole("button", { name: /^Message Lina/ })); await flush(); await flush();
  assert.ok(view.getByText("Je n’ai pas tout compris, mais j’ai adoré."));
  assert.equal(view.queryByRole("button", { name: /^React to/ }), null); assert.equal(view.queryByText("Seen"), null);
  assert.ok(!sent.includes("conversation.read") && !sent.includes("message.react"));
  console.log("PASS older database: the conversation works, new features stay hidden");
}

/** Opening a menu closes the phone keyboard: the page resizes and scrolls, and the menu must stay. */
async function menuSurvivesTheKeyboard() {
  const demo = createPeopleDemoTransport({ history: true });
  const view = render(<CafeCommunityApp identity={identity} locale="en" transport={demo.transport} peopleEnabled />);
  await flush();
  const trigger = view.getAllByRole("button", { name: /^Options for/ })[0]!;
  fireEvent.click(trigger);
  const first = view.getAllByRole("menuitem")[0]!;
  assert.equal(document.activeElement, first);
  act(() => { window.dispatchEvent(new window.Event("resize")); document.body.dispatchEvent(new window.Event("scroll")); });
  assert.equal(view.getAllByRole("menuitem")[0], first); assert.equal(document.activeElement, first, "the choice in progress keeps the focus");
  const place = trigger.getBoundingClientRect;
  trigger.getBoundingClientRect = () => ({ ...place.call(trigger), top: -90, bottom: -50 }) as DOMRect;
  act(() => { window.dispatchEvent(new window.Event("resize")); });
  assert.equal(view.queryByRole("menu"), null, "a menu never floats without its button");
  trigger.getBoundingClientRect = place;
  fireEvent.click(trigger); assert.ok(view.getByRole("menu"));
  fireEvent.wheel(document.body); assert.equal(view.queryByRole("menu"), null, "scrolling away closes it");
  fireEvent.click(trigger); fireEvent.keyDown(view.getAllByRole("menuitem")[0]!, { key: "Escape" });
  assert.equal(view.queryByRole("menu"), null); assert.equal(document.activeElement, trigger);
  console.log("PASS menu: stays open when the keyboard closes, leaves with its button");
}

/** The switch saves at once, tells the truth after a failure, and disappears when the site does not offer it. */
async function emailSwitch() {
  const demo = createPeopleDemoTransport();
  const calls: (boolean | undefined)[] = [];
  let enabled = true, fail = false;
  const emailAlerts: CafeCommunityTransport["emailAlerts"] = async (_token, wanted) => {
    calls.push(wanted);
    if (fail) return { ok: false, code: "cafe_unavailable" };
    enabled = wanted ?? enabled;
    return { ok: true, enabled };
  };
  const name = /^Email me when a message is waiting/;
  let view = render(<CafeCommunityApp identity={identity} locale="en" transport={{ ...demo.transport, emailAlerts }} peopleEnabled openMessages />);
  await flush();
  assert.equal(view.getByRole("button", { name: /^Messages/ }).getAttribute("aria-pressed") ?? view.getByRole("button", { name: /^Messages/ }).getAttribute("aria-current"), "page", "the email opens the messages directly");
  assert.deepEqual(calls, [], "nothing is asked before opening the profile");
  fireEvent.click(view.getByRole("button", { name: /My profile/ })); await flush();
  const box = () => view.getByRole("checkbox", { name }) as HTMLInputElement;
  assert.equal(box().checked, true);
  fireEvent.click(box()); await flush();
  assert.equal(box().checked, false); assert.equal(enabled, false);
  fail = true; fireEvent.click(box()); await flush();
  assert.equal(box().checked, false, "a failed save never looks saved"); assert.ok(view.getByRole("alert"));
  assert.deepEqual(calls, [undefined, false, true]);
  cleanup();
  view = render(<CafeCommunityApp identity={identity} locale="en" transport={{ ...demo.transport, emailAlerts: async () => ({ ok: false, code: "not_found" }) }} peopleEnabled />);
  await flush(); fireEvent.click(view.getByRole("button", { name: /My profile/ })); await flush();
  assert.equal(view.queryByRole("checkbox", { name }), null);
  console.log("PASS email switch: immediate, honest after a failure, hidden while unavailable");
}

main().then(async () => {
  for (const test of [emailSwitch, menuSurvivesTheKeyboard, limitedDirectoryAndEmptyState, livingConversation, tableSeatSurvivesPrivateMessages, olderDatabaseShowsNoNewFeature]) { cleanup(); await flush(); await test(); }
}).finally(() => { cleanup(); dom.window.close(); }).catch(error => { console.error(error); process.exitCode = 1; });
