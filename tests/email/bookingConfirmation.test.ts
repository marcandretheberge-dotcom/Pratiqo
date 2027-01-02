import assert from "node:assert/strict";
import test from "node:test";

process.env.APP_BASE_URL = "https://www.pratiqo.ca";

import { formatEmailPrice } from "@/lib/email/formatPrice";
import { buildEmail } from "@/lib/email/layout";
import { getBookingEmailCopy } from "@/lib/email/messages/booking";
import { buildBookingConfirmedStudentEmail } from "@/lib/email/templates/booking";

const plain = (value: string) => value.replace(/[\u00a0\u202f]/g, " ");

function confirmation(locale: "fr" | "en" | "es", creditsApplied = 0) {
  return plain(
    buildBookingConfirmedStudentEmail({
      email: "eleve@example.com",
      name: "Camille",
      teacherName: "Julie",
      discipline: "Piano",
      date: "samedi 9 janvier 2027",
      time: "10 h 00",
      durationMinutes: 60,
      price: 40,
      creditsApplied,
      location: "En ligne",
      locale,
    }).html,
  );
}

test("prices follow the language of the email", () => {
  assert.equal(plain(formatEmailPrice(40, "fr")), "40,00 $");
  assert.equal(plain(formatEmailPrice(1234.5, "fr")), "1 234,50 $");
  assert.equal(plain(formatEmailPrice(40, "en")), "$40.00");
  assert.equal(plain(formatEmailPrice(40, "es")), "$ 40,00");
  assert.equal(plain(formatEmailPrice(5, "fr", { cents: false })), "5 $");
  assert.match(confirmation("fr"), /40,00 \$/);
  assert.match(confirmation("en"), /\$40\.00/);
  assert.doesNotMatch(confirmation("fr"), /40\.00/);
});

test("credits used at checkout are subtracted in the same format", () => {
  const html = confirmation("fr", 5);
  assert.match(html, /−5,00 \$/);
  assert.match(html, /35,00 \$/);
});

test("the French confirmation says tu from start to finish", () => {
  const copy = getBookingEmailCopy("fr").confirmedStudent;
  assert.doesNotMatch([copy.intro("Camille"), copy.tipsTitle, copy.tipsHtml, copy.thanks, copy.cta].join(" "), /\b(vous|votre|vos|partagez)\b/i);
});

test("the footer shows the current year", () => {
  const html = buildEmail({ heroTitle: "Test", bodyHtml: "<p>Test</p>", locale: "fr" });
  assert.ok(html.includes(`Cours Pratiqo Inc. © ${new Date().getFullYear()}`));
});
