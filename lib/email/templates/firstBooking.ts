import { companionCreditSchedule } from "@/lib/companion/rewards";
import { formatEmailPrice } from "@/lib/email/formatPrice";
import { appBaseUrl, buildEmail, escapeHtml, infoTable, tealBox } from "@/lib/email/layout";
import type { EmailLocale } from "@/lib/email/locale";
import { getFirstBookingEmailCopy } from "@/lib/email/messages/firstBooking";
import { send } from "@/lib/email/transport";

export type FirstBookingEmailInput = {
  name: string | null;
  teacherName: string | null;
  /** Shown in the footer: Canada's anti-spam law asks for it in any email that promotes something. */
  mailingAddress: string;
  locale: EmailLocale;
};

const CONTACT = "info@pratiqo.ca";
// One subject in every language, so a single inbox filter catches these requests.
const UNSUBSCRIBE_URL = `mailto:${CONTACT}?subject=${encodeURIComponent("Désabonnement / Unsubscribe")}`;
const LINK_STYLE = "color:#2D7B72;font-weight:600;";

function advantage(number: number, title: string, bodyHtml: string): string {
  return `
        <h2 style="font-size:16px;font-weight:700;line-height:1.4;margin:24px 0 6px;color:#2C2C2A;">${number}. ${escapeHtml(title)}</h2>
        <p style="margin:0;">${bodyHtml}</p>`;
}

export function buildFirstBookingEmail(input: FirstBookingEmailInput) {
  const copy = getFirstBookingEmailCopy(input.locale);
  const base = appBaseUrl();
  const paymentsLink = `<a href="${base}/student/payments" style="${LINK_STYLE}">${escapeHtml(copy.paymentsPage)}</a>`;
  const creditRows = companionCreditSchedule().map(({ lessons, amount }): [string, string] => [
    copy.creditRow(lessons),
    formatEmailPrice(amount, input.locale, { cents: false }),
  ]);

  return {
    subject: copy.subject,
    headers: { "List-Unsubscribe": `<${UNSUBSCRIBE_URL}>` },
    html: buildEmail({
      locale: input.locale,
      heroEmoji: "🌱",
      heroTitle: copy.heroTitle,
      heroSubtitle: copy.heroSubtitle(input.teacherName),
      bodyHtml: `
        <p style="margin-top:0;">${escapeHtml(copy.greeting(input.name))}</p>
        <p style="margin-bottom:0;">${escapeHtml(copy.intro)}</p>
        ${advantage(1, copy.guaranteeTitle, `${escapeHtml(copy.guaranteeBefore)}${paymentsLink}${escapeHtml(copy.guaranteeAfter)}`)}
        ${advantage(2, copy.cancelTitle, escapeHtml(copy.cancelBody))}
        ${advantage(3, copy.creditsTitle, escapeHtml(copy.creditsBody))}
        ${infoTable(creditRows)}
        ${tealBox(`<strong>${escapeHtml(copy.keepTitle)}</strong> ${escapeHtml(copy.keepBody)}`)}
        <p style="font-size:14px;color:#6B6A65;">${escapeHtml(copy.terms)} <a href="${base}/legal/annulation" style="${LINK_STYLE}">pratiqo.ca/legal/annulation</a></p>
        <p>${escapeHtml(copy.closing)}</p>
        <p style="margin-bottom:0;">${escapeHtml(copy.signature)}</p>
      `,
      ctaText: copy.cta,
      ctaUrl: `${base}/student/progress`,
      footerExtra: `${escapeHtml(copy.why)}<br>Cours Pratiqo inc., ${escapeHtml(input.mailingAddress)}<br><a href="${UNSUBSCRIBE_URL}" style="${LINK_STYLE}">${escapeHtml(copy.unsubscribe)}</a>`,
    }),
  };
}

export async function sendFirstBookingEmail(
  input: FirstBookingEmailInput & { email: string; idempotencyKey: string },
): Promise<boolean> {
  const message = buildFirstBookingEmail(input);
  return send({
    to: input.email,
    subject: message.subject,
    html: message.html,
    headers: message.headers,
    idempotencyKey: input.idempotencyKey,
  });
}
