import { appBaseUrl, buildEmail, escapeHtml, infoTable, tealBox } from "@/lib/email/layout";
import type { EmailLocale } from "@/lib/email/locale";
import { send } from "@/lib/email/transport";

export type CafeUnreadEmail = {
  name: string;
  /** Up to three accepted contacts, newest first. */
  contacts: { name: string; messages: number }[];
  conversations: number;
  requests: number;
  unsubscribeToken: string;
};

const COPY = {
  fr: {
    oneNamed: (name: string) => `${name} t’a écrit au Café des langues`,
    one: "Un message t’attend au Café des langues",
    many: (n: number) => `${n} conversations t’attendent au Café des langues`,
    request: (n: number) => n === 1 ? "Quelqu’un aimerait te parler au Café des langues" : `${n} personnes aimeraient te parler au Café des langues`,
    hero: "On t’attend au Café",
    greeting: (name: string | null) => name ? `Bonjour ${name},` : "Bonjour,",
    waiting: "Voici ce qui t’attend :",
    contact: "Un de tes contacts",
    messages: (n: number) => n === 1 ? "1 message" : `${n} messages`,
    others: (n: number) => n === 1 ? "Une autre conversation" : `${n} autres conversations`,
    unread: "Non lu",
    requests: "Demandes de contact",
    privacy: "Pour protéger ta vie privée, les messages ne sont pas copiés dans ce courriel.",
    read: "Lire mes messages",
    see: "Voir la demande",
    why: "Tu reçois ce courriel parce que tu es membre du Café des langues. Un par jour au maximum, seulement quand quelque chose t’attend.",
    stop: "Ne plus recevoir ces courriels",
  },
  en: {
    oneNamed: (name: string) => `${name} wrote to you at Café des langues`,
    one: "A message is waiting for you at Café des langues",
    many: (n: number) => `${n} conversations are waiting for you at Café des langues`,
    request: (n: number) => n === 1 ? "Someone would like to talk with you at Café des langues" : `${n} people would like to talk with you at Café des langues`,
    hero: "You have something waiting at the Café",
    greeting: (name: string | null) => name ? `Hello ${name},` : "Hello,",
    waiting: "Here is what is waiting for you:",
    contact: "One of your contacts",
    messages: (n: number) => n === 1 ? "1 message" : `${n} messages`,
    others: (n: number) => n === 1 ? "One other conversation" : `${n} other conversations`,
    unread: "Unread",
    requests: "Contact requests",
    privacy: "To protect your privacy, messages are not copied into this email.",
    read: "Read my messages",
    see: "See the request",
    why: "You are receiving this email because you are a member of Café des langues. One a day at most, only when something is waiting for you.",
    stop: "Stop these emails",
  },
  es: {
    oneNamed: (name: string) => `${name} te escribió en el Café des langues`,
    one: "Un mensaje te espera en el Café des langues",
    many: (n: number) => `${n} conversaciones te esperan en el Café des langues`,
    request: (n: number) => n === 1 ? "Alguien quiere hablar contigo en el Café des langues" : `${n} personas quieren hablar contigo en el Café des langues`,
    hero: "Te esperamos en el Café",
    greeting: (name: string | null) => name ? `Hola, ${name}:` : "Hola:",
    waiting: "Esto es lo que te espera:",
    contact: "Uno de tus contactos",
    messages: (n: number) => n === 1 ? "1 mensaje" : `${n} mensajes`,
    others: (n: number) => n === 1 ? "Otra conversación" : `${n} conversaciones más`,
    unread: "Sin leer",
    requests: "Solicitudes de contacto",
    privacy: "Para proteger tu privacidad, los mensajes no se copian en este correo.",
    read: "Leer mis mensajes",
    see: "Ver la solicitud",
    why: "Recibes este correo porque eres miembro del Café des langues. Como máximo uno al día, solo cuando algo te espera.",
    stop: "No recibir más estos correos",
  },
} satisfies Record<EmailLocale, unknown>;

/**
 * Café names are free text. In a subject line sent by Pratiqo, a name that looks like a
 * link or an address could be used as an advertisement: it is replaced, never shown.
 */
export function safeCafeName(raw: string): string | null {
  const name = raw.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim();
  if (!name || name.length > 40 || /[@/\\<>]|:\/|\bwww\b|[\p{L}\p{N}]\.[\p{L}\p{N}]{2,}/iu.test(name)) return null;
  return name;
}

export function buildCafeUnreadEmail(input: CafeUnreadEmail & { locale: EmailLocale }) {
  const copy = COPY[input.locale];
  const base = appBaseUrl();
  const names = input.contacts.map(contact => safeCafeName(contact.name));
  const rows: [string, string][] = input.contacts.map((contact, index) => [names[index] ?? copy.contact, copy.messages(contact.messages)]);
  const others = input.conversations - input.contacts.length;
  if (others > 0) rows.push([copy.others(others), copy.unread]);
  if (input.requests > 0) rows.push([copy.requests, String(input.requests)]);
  const subject = input.conversations === 0 ? copy.request(input.requests)
    : input.conversations > 1 ? copy.many(input.conversations)
    : names[0] ? copy.oneNamed(names[0]) : copy.one;
  const token = encodeURIComponent(input.unsubscribeToken);
  const stopUrl = `${base}/cafe/courriels?t=${token}&l=${input.locale}`;
  return {
    subject,
    ctaUrl: `${base}/cafe?step=messages`,
    stopUrl,
    headers: {
      // The "Unsubscribe" button that Gmail and Apple Mail show next to the sender.
      "List-Unsubscribe": `<${base}/api/cafe/emails/unsubscribe?t=${token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    html: buildEmail({
      locale: input.locale,
      heroEmoji: "☕",
      heroTitle: copy.hero,
      heroSubtitle: "Café des langues",
      bodyHtml: `
        <p>${escapeHtml(copy.greeting(safeCafeName(input.name)))}</p>
        <p>${escapeHtml(copy.waiting)}</p>
        ${infoTable(rows)}
        ${input.conversations > 0 ? tealBox(escapeHtml(copy.privacy)) : ""}
      `,
      ctaText: input.conversations > 0 ? copy.read : copy.see,
      ctaUrl: `${base}/cafe?step=messages`,
      footerExtra: `${escapeHtml(copy.why)}<br><a href="${escapeHtml(stopUrl)}" style="color:#2D7B72;font-weight:600;">${escapeHtml(copy.stop)}</a>`,
    }),
  };
}

export async function sendCafeUnreadEmail(input: CafeUnreadEmail & { email: string; locale: EmailLocale; idempotencyKey: string }): Promise<boolean> {
  const message = buildCafeUnreadEmail(input);
  return send({ to: input.email, subject: message.subject, html: message.html, headers: message.headers, idempotencyKey: input.idempotencyKey });
}
