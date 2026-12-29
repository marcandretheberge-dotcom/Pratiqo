/** Pure conversation rules: grouping, dates, delivery. No React, no network. */
import type { CafeChatMessage, CafeMember, CafeReaction, CafeReactionKey } from "@/lib/cafe/communityTypes";
import { cafeText, type CommunityLocale } from "./copy";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** Same person, less than this apart: one visual group. */
const GROUP_GAP = 5 * MINUTE;
/** A new date line after this much silence, or on a new day. */
const SEPARATOR_GAP = HOUR;

export type OutgoingMessage = {
  /** Also the server's idempotency key: a retry can never post twice. */
  id: string;
  roomId: string;
  body: string;
  createdAt: string;
  /** My message ids already on screen when this one was written. */
  known: ReadonlySet<string>;
  status: "sending" | "sent" | "failed";
  code?: string;
};

/**
 * What still has to be shown from the outbox. The server never returns the request key, so an
 * outgoing message is settled by one new message of mine with the same text, used only once.
 */
export function unsettled(outbox: OutgoingMessage[], messages: CafeChatMessage[], meId: string): OutgoingMessage[] {
  const used = new Set<string>();
  return outbox.filter(item => {
    const match = messages.find(message => message.sender.id === meId && message.body === item.body && !item.known.has(message.id) && !used.has(message.id));
    if (match) used.add(match.id);
    return !match;
  });
}

export type ThreadEntry = {
  key: string;
  message: CafeChatMessage;
  own: boolean;
  pending?: OutgoingMessage;
  /** Show a date line above this message. */
  separator: boolean;
  first: boolean;
  last: boolean;
};

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function buildThread(messages: CafeChatMessage[], pending: OutgoingMessage[], me: CafeMember): ThreadEntry[] {
  const all = [
    ...messages.map(message => ({ key: message.id, message, pending: undefined as OutgoingMessage | undefined })),
    ...pending.map(item => ({ key: item.id, message: { id: item.id, roomId: item.roomId, sender: me, body: item.body, createdAt: item.createdAt }, pending: item })),
  ];
  const starts = all.map(({ message }, index) => {
    const previous = all[index - 1]?.message;
    if (!previous) return { separator: true, first: true };
    const gap = Date.parse(message.createdAt) - Date.parse(previous.createdAt);
    const separator = gap >= SEPARATOR_GAP || !sameDay(new Date(message.createdAt), new Date(previous.createdAt));
    return { separator, first: separator || previous.sender.id !== message.sender.id || gap >= GROUP_GAP };
  });
  return all.map((entry, index) => ({
    ...entry, own: entry.message.sender.id === me.id, ...starts[index], last: starts[index + 1]?.first ?? true,
  }));
}

export function clock(iso: string, locale: CommunityLocale): string {
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function dateLine(iso: string, now: number, locale: CommunityLocale): string {
  const date = new Date(iso), today = new Date(now), yesterday = new Date(now);
  yesterday.setDate(today.getDate() - 1);
  const day = sameDay(date, today) ? cafeText(locale, "Aujourd’hui", "Today", "Hoy")
    : sameDay(date, yesterday) ? cafeText(locale, "Hier", "Yesterday", "Ayer")
    : new Intl.DateTimeFormat(locale, now - date.getTime() < 6 * DAY ? { weekday: "long" }
      : { day: "numeric", month: "long", ...(date.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }) }).format(date);
  return `${day.charAt(0).toLocaleUpperCase(locale)}${day.slice(1)}, ${clock(iso, locale)}`;
}

/** Conversation list time. A small clock difference between two computers never reads as the future. */
export function shortAgo(iso: string, now: number, locale: CommunityLocale): string {
  const age = Math.max(0, now - Date.parse(iso)), date = new Date(iso);
  if (age < MINUTE) return cafeText(locale, "maintenant", "now", "ahora");
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min`;
  if (age < DAY) return `${Math.floor(age / HOUR)} h`;
  return new Intl.DateTimeFormat(locale, age < 6 * DAY ? { weekday: "short" }
    : { day: "numeric", month: "short", ...(date.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) }).format(date);
}

export const REACTIONS: Record<CafeReactionKey, readonly [emoji: string, fr: string, en: string, es: string]> = {
  like: ["👍", "J’aime", "Like", "Me gusta"],
  love: ["❤️", "J’adore", "Love", "Me encanta"],
  laugh: ["😂", "Haha", "Haha", "Jaja"],
  wow: ["😮", "Oh !", "Wow", "Guau"],
  sad: ["😢", "Triste", "Sad", "Triste"],
  thanks: ["🙏", "Merci", "Thanks", "Gracias"],
};

/** Show my choice at once, while the server saves it. */
export function withMyReaction(reactions: CafeReaction[], mine: CafeReactionKey | null): CafeReaction[] {
  const others = reactions.map(item => item.mine ? { ...item, mine: false, count: item.count - 1 } : item).filter(item => item.count > 0);
  if (!mine) return others;
  return others.some(item => item.reaction === mine)
    ? others.map(item => item.reaction === mine ? { ...item, mine: true, count: item.count + 1 } : item)
    : [...others, { reaction: mine, count: 1, mine: true }];
}

export function isEmojiOnly(body: string): boolean {
  return /^(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*\s*){1,3}$/u.test(body);
}

/** First words in the languages two people share. They fill the box; nothing is sent on its own. */
const HELLO: Record<string, string> = {
  fr: "Bonjour ! On fait connaissance ?", en: "Hi! Shall we chat?", es: "¡Hola! ¿Charlamos?",
  it: "Ciao! Facciamo due chiacchiere?", pt: "Olá! Vamos conversar?", de: "Hallo! Wollen wir uns unterhalten?",
  ja: "はじめまして！お話ししませんか？", ko: "안녕하세요! 같이 이야기해요.", zh: "你好！我们聊聊吧？",
};
export function helloStarters(languages: string[]): Array<{ language: string; text: string }> {
  const seen = new Set<string>();
  return languages.flatMap(code => {
    const primary = code.toLowerCase().split("-")[0], language = primary === "cmn" ? "zh" : primary;
    if (!HELLO[language] || seen.has(language)) return [];
    seen.add(language);
    return [{ language, text: HELLO[language] }];
  }).slice(0, 3);
}
