import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";

process.env.APP_BASE_URL = "https://www.pratiqo.ca";

import { maybeSendFirstBookingEmail } from "@/lib/bookings/firstBookingEmail";
import { COMPANIONS, type CompanionType } from "@/lib/companions";
import { companionCreditSchedule, getCompanionMilestoneForCompletedLesson } from "@/lib/companion/rewards";
import { buildFirstBookingEmail, type sendFirstBookingEmail } from "@/lib/email/templates/firstBooking";
import { FIRST_LESSON_CLAIM_WINDOW_MS } from "@/lib/guarantee/firstLesson";

const ADDRESS = "123, rue Exemple, Saint-Georges (Québec) G0G 0G0";
const LOCALES = ["fr", "en", "es"] as const;

function build(locale: (typeof LOCALES)[number], overrides: Partial<Parameters<typeof buildFirstBookingEmail>[0]> = {}) {
  return buildFirstBookingEmail({ name: "Camille", teacherName: "Julie", mailingAddress: ADDRESS, locale, ...overrides });
}

/** What the reader sees: no tags, plain spaces. */
function text(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;|\u00a0|\u202f/g, " ")
    .replace(/\s+/g, " ");
}

test("the announced credit scale is the one that is really awarded", () => {
  const schedule = companionCreditSchedule();
  assert.deepEqual(schedule, [
    { lessons: 6, amount: 5 },
    { lessons: 16, amount: 10 },
    { lessons: 31, amount: 15 },
    { lessons: 51, amount: 25 },
  ]);
  for (const type of Object.keys(COMPANIONS) as CompanionType[]) {
    const awarded = Array.from({ length: 80 }, (_, index) => index + 1).flatMap((lessons) => {
      const milestone = getCompanionMilestoneForCompletedLesson(type, lessons);
      return milestone ? [{ lessons, amount: milestone.amount }] : [];
    });
    assert.deepEqual(awarded, schedule, type);
  }
});

test("each language shows the whole scale", () => {
  const expected = {
    fr: ["6e cours terminé 5 $", "16e cours terminé 10 $", "31e cours terminé 15 $", "51e cours terminé 25 $"],
    en: ["6th lesson completed $5", "16th lesson completed $10", "31st lesson completed $15", "51st lesson completed $25"],
    es: ["6.ª clase terminada $ 5", "16.ª clase terminada $ 10", "31.ª clase terminada $ 15", "51.ª clase terminada $ 25"],
  };
  for (const locale of LOCALES) {
    const body = text(build(locale).html);
    for (const row of expected[locale]) assert.ok(body.includes(row), `${locale}: ${row}`);
  }
});

test("the guarantee is announced as a reviewed request, within the real delay", () => {
  assert.equal(FIRST_LESSON_CLAIM_WINDOW_MS, 24 * 60 * 60 * 1000);
  assert.match(text(build("fr").html), /dans les 24 heures suivant la fin du cours, depuis Mes paiements et reçus \. Notre équipe étudie chaque demande/);
  assert.match(text(build("en").html), /within 24 hours of the end of the lesson, from My payments and receipts \. Our team reviews every request/);
  assert.match(text(build("es").html), /dentro de las 24 horas posteriores al final de la clase, desde Mis pagos y recibos \. Nuestro equipo examina cada solicitud/);
});

test("the French and Spanish versions keep one way of addressing the student", () => {
  assert.doesNotMatch(text(build("fr").html), /\b(vous|votre|vos)\b/i);
  assert.doesNotMatch(text(build("es").html), /\b(usted|ustedes|tienes|puedes)\b/i);
});

test("every version carries the mailing address and a way out", () => {
  for (const locale of LOCALES) {
    const message = build(locale);
    assert.ok(text(message.html).includes(`Cours Pratiqo inc., ${ADDRESS}`), locale);
    assert.match(message.html, /href="mailto:info@pratiqo\.ca\?subject=[^"]+"/, locale);
    assert.match(message.headers["List-Unsubscribe"], /^<mailto:info@pratiqo\.ca\?subject=[^>\s]+>$/, locale);
  }
});

test("names and address are escaped, and missing names leave no gap", () => {
  const hostile = build("fr", { name: "<b>A</b>", teacherName: "<img src=x>", mailingAddress: "<script>1</script>" }).html;
  assert.doesNotMatch(hostile, /<b>A<\/b>|<img src=x>|<script>/);
  for (const locale of LOCALES) {
    const body = text(build(locale, { name: null, teacherName: null }).html);
    assert.doesNotMatch(body, /null|undefined/, locale);
  }
  assert.match(text(build("fr", { name: null, teacherName: null }).html), /Ton premier cours est réservé\. .*Bonjour,/);
});

type Counts = { payments?: number | null; bookings?: number | null; error?: boolean };

/** Answers the two counts and records the filters they used. */
function fakeAdmin(counts: Counts) {
  const filters: string[] = [];
  const admin = {
    from(table: string) {
      const reply = { count: table === "booking_payments" ? counts.payments : counts.bookings, error: counts.error ? { code: "XX" } : null };
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "in"]) {
        query[method] = (...args: unknown[]) => {
          filters.push(`${table}.${method}(${JSON.stringify(args)})`);
          return query;
        };
      }
      query.then = (resolve: (value: unknown) => void) => resolve(reply);
      return query;
    },
  };
  return { admin: admin as unknown as Pick<SupabaseClient, "from">, filters };
}

type Delivery = Parameters<typeof sendFirstBookingEmail>[0];
const request = {
  studentId: "student-1",
  bookingId: "booking-1",
  email: "eleve@example.com",
  studentName: "  Camille ",
  teacherName: "",
  locale: "fr" as const,
};

async function run(counts: Counts, options: { address?: string; email?: string | null; fail?: boolean } = {}) {
  const before = process.env.PRATIQO_MAILING_ADDRESS;
  const sent: Delivery[] = [];
  const { admin, filters } = fakeAdmin(counts);
  process.env.PRATIQO_MAILING_ADDRESS = options.address ?? ADDRESS;
  const logError = console.error;
  console.error = () => {};
  try {
    const outcome = await maybeSendFirstBookingEmail(
      admin,
      { ...request, email: options.email === undefined ? request.email : options.email },
      async (input) => {
        if (options.fail) throw new Error("provider down");
        sent.push(input);
        return true;
      },
    );
    return { outcome, sent, filters };
  } finally {
    console.error = logError;
    if (before === undefined) delete process.env.PRATIQO_MAILING_ADDRESS;
    else process.env.PRATIQO_MAILING_ADDRESS = before;
  }
}

test("the first paid booking sends one email", async () => {
  const { outcome, sent, filters } = await run({ payments: 0, bookings: 0 });
  assert.equal(outcome, "sent");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].name, "Camille");
  assert.equal(sent[0].teacherName, null);
  assert.equal(sent[0].mailingAddress, ADDRESS);
  assert.equal(sent[0].idempotencyKey, "first-booking/student-1");
  // The booking that was just paid never counts against itself.
  assert.ok(filters.includes('booking_payments.neq(["booking_id","booking-1"])'));
  assert.ok(filters.includes('bookings.neq(["id","booking-1"])'));
  // A lesson that was paid and then refunded was still a first booking.
  assert.ok(filters.includes('booking_payments.in(["payment_status",["paid","partially_refunded","refunded","disputed"]])'));
  assert.ok(filters.includes('bookings.in(["status",["confirmed","completed"]])'));
});

test("a student who already paid once gets nothing", async () => {
  for (const counts of [{ payments: 1, bookings: 0 }, { payments: 0, bookings: 1 }]) {
    const { outcome, sent } = await run(counts);
    assert.equal(outcome, "not_first");
    assert.equal(sent.length, 0);
  }
});

test("without a mailing address nothing is looked up or sent", async () => {
  const { outcome, sent, filters } = await run({ payments: 0, bookings: 0 }, { address: "   " });
  assert.equal(outcome, "switched_off");
  assert.equal(sent.length, 0);
  assert.equal(filters.length, 0);
});

test("a doubt or a failure never sends and never throws", async () => {
  assert.equal((await run({ payments: 0, bookings: 0 }, { email: null })).outcome, "no_email");
  assert.equal((await run({ payments: 0, bookings: 0, error: true })).outcome, "failed");
  assert.equal((await run({ payments: null, bookings: 0 })).outcome, "failed");
  assert.equal((await run({ payments: 0, bookings: 0 }, { fail: true })).outcome, "failed");
});

test("both places that confirm a booking send it, after the payment work", () => {
  const webhook = readFileSync("app/api/stripe/webhook/route.ts", "utf8");
  const successPage = readFileSync("app/(app)/booking/success/page.tsx", "utf8");
  const call = "await maybeSendFirstBookingEmail(admin, {";
  assert.ok(webhook.indexOf(call) > webhook.indexOf("await deductCredits("), "webhook: after the credits are deducted");
  assert.ok(successPage.indexOf(call) > successPage.indexOf("await sendBookingConfirmedTeacher("), "success page: after the confirmations");
  for (const source of [webhook, successPage]) assert.equal(source.split(call).length, 2);
});
