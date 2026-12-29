"use client";

import { useMemo, useState } from "react";
import type { CafeCommunityTransport } from "@/lib/cafe/communityClient";
import type { CafeChatMessage, CafeFriend, CafeMember, CafePerson } from "@/lib/cafe/communityTypes";
import { createCommunityDemoTransport } from "./CafeCommunityDemo";
import { CafeCommunityApp } from "./CafeCommunityApp";
import { withMyReaction } from "./chatModel";
import type { CommunityLocale } from "./copy";

const ME = "00000000-0000-4000-8000-000000000001";
const MAYA = "00000000-0000-4000-8000-000000000002";
const INCOMING = "20000000-0000-4000-8000-000000000001";
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

/** Deliberate in-browser demo, never imported by /cafe or its server handlers. */
export function createPeopleDemoTransport({ history = false }: { history?: boolean } = {}) {
  const rooms = createCommunityDemoTransport();
  const friends: CafeFriend[] = [];
  const messages: CafeChatMessage[] = [];
  /** Conversation id to the moment I, then the other person, last read it. */
  const myReads = new Map<string, string>(), peerReads = new Map<string, string>();
  const say = (roomId: string, sender: CafeMember, body: string, minutes: number, reactions: CafeChatMessage["reactions"] = []) =>
    messages.push({ id: crypto.randomUUID(), roomId, sender, body, createdAt: minutesAgo(minutes), reactions });
  const photos = new Map<string, Blob>();
  let me: CafeMember | null = null;
  let seeded = false;
  let failNext = false;
  const basePeople: CafePerson[] = [
    { id: "00000000-0000-4000-8000-000000000004", displayName: "Lina · démo", nativeLanguages: ["es"], learningLanguages: ["fr", "en"], online: true, roomId: null },
    { id: "00000000-0000-4000-8000-000000000005", displayName: "Sam · démo", nativeLanguages: ["en"], learningLanguages: ["it"], online: false, roomId: null },
    { id: "00000000-0000-4000-8000-000000000006", displayName: "Inès · démo", nativeLanguages: ["fr"], learningLanguages: ["de", "es"], online: true, roomId: null },
  ];
  let people: CafePerson[] = [];
  let emails = true;
  const transport: CafeCommunityTransport = {
    async snapshot(token, roomId, signal) {
      const direct = friends.find(friend => friend.id === roomId);
      const snapshot = await rooms.snapshot(token, direct ? null : roomId, signal);
      if (!snapshot.ok) return snapshot;
      if (!me) me = { ...snapshot.me!, discoverable: false };
      people = [...snapshot.people, ...basePeople].filter(person => !snapshot.blockedMembers.some(blocked => blocked.id === person.id));
      if (!seeded) {
        seeded = true;
        const maya = people.find(person => person.id === MAYA)!;
        friends.push({ id: INCOMING, member: maya, direction: "incoming", status: "pending", introduction: "Bonjour Alex ! Je pratique le français. On fait connaissance ?", updatedAt: new Date().toISOString() });
        if (history) {
          const [lina, sam] = basePeople, withLina = "20000000-0000-4000-8000-000000000002", withSam = "20000000-0000-4000-8000-000000000003";
          friends.push({ id: withLina, member: lina, direction: "outgoing", status: "accepted", introduction: "¡Hola Lina!", updatedAt: minutesAgo(3_000) },
            { id: withSam, member: sam, direction: "incoming", status: "accepted", introduction: "Hi Alex!", updatedAt: minutesAgo(9_000) });
          say(withSam, sam, "See you tomorrow?", 4_000);
          say(withSam, me, "Yes, see you!", 3_990);
          say(withLina, me, "¡Hola Lina! ¿Charlamos?", 1_500);
          say(withLina, lina, "¡Hola Alex! Claro que sí 😊", 1_497);
          say(withLina, lina, "¿Qué tal tu día?", 1_496, [{ reaction: "love", count: 1, mine: true }]);
          say(withLina, me, "Muy bien, gracias. Hoy cociné con mi hermana.", 42);
          say(withLina, me, "Et toi, tu as pratiqué ton français ?", 41, [{ reaction: "laugh", count: 1, mine: false }]);
          say(withLina, lina, "Un peu ! J’ai écouté une chanson ce matin.", 12);
          say(withLina, lina, "Je n’ai pas tout compris, mais j’ai adoré.", 11);
          myReads.set(withLina, minutesAgo(30)); peerReads.set(withLina, minutesAgo(20));
          myReads.set(withSam, minutesAgo(3_000)); peerReads.set(withSam, minutesAgo(3_000));
        }
      }
      if (direct && direct.status !== "accepted") return { ok: false, code: "room_access_denied" };
      return structuredClone({ ...snapshot, me, people,
        friends: friends.map(friend => {
          const thread = messages.filter(message => message.roomId === friend.id), last = thread.at(-1), read = myReads.get(friend.id) ?? "";
          return friend.status !== "accepted" ? friend : { ...friend, member: { ...friend.member, online: people.find(person => person.id === friend.member.id)?.online ?? false },
            unread: thread.filter(message => message.sender.id !== ME && message.createdAt > read).length, lastMessage: last ? { body: last.body, createdAt: last.createdAt, mine: last.sender.id === ME } : null };
        }),
        room: direct ? {
          kind: "direct", id: direct.id, title: direct.member.displayName, languages: direct.member.learningLanguages,
          creator: me, mode: "now", state: "live", startsAt: null, capacity: 2, participants: [me, direct.member],
          rsvpCount: 0, myRsvp: false, messages: messages.filter(message => message.roomId === direct.id), peerReadAt: peerReads.get(direct.id) ?? null,
        } : snapshot.room,
      });
    },
    async command(token, command, signal, keepalive) {
      if (failNext && command.action !== "presence.heartbeat" && command.action !== "presence.leave") {
        failNext = false; throw new Error("Explicit demo network failure");
      }
      if (command.action === "friend.request") {
        const member = people.find(person => person.id === command.targetId);
        if (!member) return { ok: false, code: "member_not_found" };
        const existing = friends.find(friend => friend.member.id === member.id);
        if (existing) return { ok: true, friendshipId: existing.id };
        friends.push({ id: command.requestId, member, direction: "outgoing", status: "pending", introduction: command.introduction, updatedAt: new Date().toISOString() });
        return { ok: true, friendshipId: command.requestId };
      }
      if (command.action === "friend.respond" || command.action === "friend.remove") {
        const i = friends.findIndex(friend => friend.id === command.friendshipId);
        if (i < 0) return { ok: false, code: "friendship_not_found" };
        if (command.action === "friend.respond" && command.accept) friends[i].status = "accepted";
        else friends.splice(i, 1);
        return { ok: true };
      }
      if ("roomId" in command && friends.some(friend => friend.id === command.roomId)) {
        const direct = friends.find(friend => friend.id === command.roomId)!;
        if (direct.status !== "accepted") return { ok: false, code: "room_access_denied" };
        if (command.action === "room.join" || command.action === "room.leave") return { ok: true, roomId: direct.id };
        if (command.action === "presence.heartbeat") return { ok: true };
        if (command.action === "message.send" && me) {
          if (!messages.some(message => message.id === command.requestId)) messages.push({ id: command.requestId, roomId: direct.id, body: command.body, sender: me, createdAt: new Date().toISOString(), reactions: [] });
          return { ok: true };
        }
        if (command.action === "conversation.read") { myReads.set(direct.id, new Date().toISOString()); return { ok: true }; }
        if (command.action === "message.react") {
          const target = messages.find(message => message.id === command.messageId);
          if (!target) return { ok: false, code: "message_not_found" };
          target.reactions = withMyReaction(target.reactions ?? [], command.reaction);
          return { ok: true };
        }
        if (command.action === "report.submit") return { ok: true, reportId: crypto.randomUUID() };
        return { ok: false, code: "not_allowed" };
      }
      if (command.action === "profile.save" && me) me = { ...me, displayName: command.displayName, nativeLanguages: command.nativeLanguages, learningLanguages: command.learningLanguages, discoverable: command.discoverable ?? me.discoverable };
      if (command.action === "member.block") {
        for (let i = friends.length - 1; i >= 0; i--) if (friends[i].member.id === command.targetId) friends.splice(i, 1);
      }
      return rooms.command(token, command, signal, keepalive);
    },
    async photo(_token, id) { return photos.get(id) ?? null; },
    async emailAlerts(_token, enabled) { if (enabled !== undefined) emails = enabled; return { ok: true, enabled: emails }; },
    async savePhoto(_token, file) {
      if (!me) return { ok: false, code: "profile_required" };
      if (file) photos.set(ME, file); else photos.delete(ME);
      me = { ...me, avatarVersion: file ? crypto.randomUUID() : null };
      return { ok: true };
    },
  };
  return {
    transport,
    acceptDemoRequests: () => { for (const friend of friends) if (friend.direction === "outgoing") friend.status = "accepted"; },
    failNext: () => { failNext = true; },
    /** The other person opens every conversation. */
    peerReads: () => { for (const friend of friends) peerReads.set(friend.id, new Date().toISOString()); },
    /** They answer in the conversation that spoke last. */
    peerReplies: (body: string) => {
      const friend = friends.find(item => item.id === messages.at(-1)?.roomId) ?? friends.find(item => item.status === "accepted");
      if (friend) say(friend.id, friend.member, body, 0);
    },
  };
}

export function CafePeopleDemo() {
  const [locale, setLocale] = useState<CommunityLocale>("fr");
  const [revision, setRevision] = useState(0);
  const demo = useMemo(() => { void revision; return createPeopleDemoTransport({ history: true }); }, [revision]);
  return <>
    <div style={{ background: "#fff0cd", color: "#513e0e", padding: "12px 20px", fontSize: 13, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
      <strong>PREVIEW · Personnes fictives, aucun envoi.</strong>
      <details>
        <summary style={{ cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center" }}>Scénarios de test</summary>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, paddingBottom: 12 }}>
          <span>Recharger efface la démo.</span>
          <label>Interface <select aria-label="Langue de la démonstration" value={locale} onChange={event => setLocale(event.target.value as CommunityLocale)}><option value="fr">FR</option><option value="en">EN</option><option value="es">ES</option></select></label>
          <button onClick={() => demo.acceptDemoRequests()}>Simuler l’acceptation du destinataire</button>
          <button onClick={() => demo.peerReads()}>Simuler « Vu »</button>
          <button onClick={() => demo.peerReplies("Super ! On continue demain ?")}>Simuler une réponse</button>
          <button onClick={() => demo.failNext()}>Simuler une erreur réseau</button>
          <button onClick={() => setRevision(value => value + 1)}>Réinitialiser</button>
        </div>
      </details>
    </div>
    <CafeCommunityApp key={revision} identity={{ userId: ME, accessToken: "explicit-people-preview-fixture" }} transport={demo.transport} locale={locale} peopleEnabled videoEnabled={false} />
  </>;
}
