/**
 * Runs the real Stripe webhook route with signed events.
 *
 * Regression: on 2026-12-30 the two events of one lesson payment arrived
 * together. One confirmed the booking, the other refunded it.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { stripe } from "@/lib/stripe";
import { claimPaidBooking } from "@/lib/bookings/claimPaidBooking";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { POST } from "@/app/api/stripe/webhook/route";
import { FakeBackend, type Row } from "../helpers/fakeBackend";

const WEBHOOK_SECRET = "whsec_fake";
process.env.STRIPE_SECRET_KEY = "sk_test_fake";
process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
delete process.env.VERCEL_ENV;

const BOOKING = "booking-1";
const PAYMENT = "pi_lesson";

const refunds: string[] = [];
stripe.refunds.create = (async (params: { payment_intent: string }) => {
  refunds.push(params.payment_intent);
  return { id: "re_1", status: "succeeded" };
}) as unknown as typeof stripe.refunds.create;
stripe.paymentIntents.retrieve = (async (id: string) => ({ id, latest_charge: "ch_1" })) as unknown as typeof stripe.paymentIntents.retrieve;
stripe.charges.retrieve = (async (id: string) => ({ id, created: 1_798_691_026, receipt_url: null })) as unknown as typeof stripe.charges.retrieve;

function setup(booking: Row = {}): FakeBackend {
  refunds.length = 0;
  const backend = new FakeBackend();
  backend.install();
  backend.tables = {
    bookings: [
      {
        id: BOOKING,
        teacher_id: "teacher-row",
        student_id: "student-user",
        status: "pending_payment",
        stripe_payment_intent_id: null,
        slot_date: "2027-01-08",
        date: "2027-01-08",
        time_slot: "10h00",
        time: "10h00",
        price: 50,
        duration_minutes: 60,
        teaching_mode: "domicile",
        credits_applied: 0,
        ...booking,
      },
    ],
    teachers: [{ id: "teacher-row", user_id: "teacher-user", name: "Prof Test", discipline: "Guitare" }],
    profiles: [
      { id: "student-user", name: "Eleve Test", email: "student@example.test", plan: "free" },
      { id: "teacher-user", name: "Prof Test", email: "teacher@example.test", plan: "free" },
    ],
  };
  return backend;
}

const metadata = {
  booking_id: BOOKING,
  amount_cents: "5000",
  subtotal_cents: "5000",
  platform_fee_cents: "750",
  teacher_net_cents: "4250",
  commission_rate: "0.15",
};

function deliver(type: string, object: Row): Promise<Response> {
  const payload = JSON.stringify({ id: `evt_${type}`, object: "event", type, livemode: false, data: { object } });
  return POST(
    new Request("https://www.pratiqo.test/api/stripe/webhook", {
      method: "POST",
      body: payload,
      headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }) },
    }),
  );
}

const paymentSucceeded = () =>
  deliver("payment_intent.succeeded", {
    id: PAYMENT, amount: 5000, amount_received: 5000, currency: "cad", latest_charge: "ch_1", metadata,
  });
const checkoutCompleted = () =>
  deliver("checkout.session.completed", {
    id: "cs_1", mode: "payment", payment_status: "paid", payment_intent: PAYMENT, amount_total: 5000, currency: "cad", metadata,
  });

/** Holds the first booking reads until both deliveries have seen `pending_payment`. */
function forceSimultaneousReads(backend: FakeBackend): void {
  let waiting = 0;
  let release = () => {};
  const bothHaveRead = new Promise<void>((resolve) => { release = resolve; });
  backend.beforeRequest = async ({ method, table, params }) => {
    if (method !== "GET" || table !== "bookings" || !params.get("select")?.includes("teacher_id")) return;
    if (waiting >= 2) return;
    waiting += 1;
    if (waiting === 2) setTimeout(release, 20);
    await bothHaveRead;
  };
}

const confirmationsTo = (backend: FakeBackend, to: string) =>
  backend.emails.filter((email) => email.to === to && !/reçu|receipt/i.test(email.subject));

test("two simultaneous events for one payment confirm the lesson and refund nothing", async () => {
  const backend = setup();
  forceSimultaneousReads(backend);
  try {
    const responses = await Promise.all([paymentSucceeded(), checkoutCompleted()]);

    assert.deepEqual(responses.map((response) => response.status), [200, 200]);
    assert.deepEqual(refunds, [], "the student's payment must not be refunded");
    assert.equal(backend.rows("bookings")[0].status, "confirmed");
    assert.equal(backend.rows("bookings")[0].stripe_payment_intent_id, PAYMENT);
    assert.equal(backend.rows("booking_payments").length, 1);
    assert.equal(backend.rows("booking_payments")[0].payment_status, "paid");
    assert.equal(confirmationsTo(backend, "student@example.test").length, 1, "one confirmation for the student");
    assert.equal(confirmationsTo(backend, "teacher@example.test").length, 1, "one confirmation for the teacher");
  } finally {
    backend.uninstall();
  }
});

test("events that arrive one after the other still refund nothing", async () => {
  const backend = setup();
  try {
    await checkoutCompleted();
    await paymentSucceeded();
    assert.deepEqual(refunds, []);
    assert.equal(backend.rows("bookings")[0].status, "confirmed");
  } finally {
    backend.uninstall();
  }
});

test("a payment for a booking cancelled before it was paid is still refunded", async () => {
  const backend = setup({ status: "cancelled" });
  try {
    assert.equal((await paymentSucceeded()).status, 200);
    assert.deepEqual(refunds, [PAYMENT]);
    assert.equal(backend.rows("bookings")[0].status, "cancelled");
  } finally {
    backend.uninstall();
  }
});

test("a repeated event after a later cancellation leaves the money to the cancellation policy", async () => {
  const backend = setup({ status: "cancelled", stripe_payment_intent_id: PAYMENT });
  // The freed slot was taken by someone else in the meantime.
  backend.rows("bookings").push({
    id: "booking-2", teacher_id: "teacher-row", status: "confirmed", slot_date: "2027-01-08", time_slot: "10h00",
  });
  backend.rows("booking_payments").push({ id: "pay-1", booking_id: BOOKING, payment_status: "refunded", refund_status: "refunded" });
  try {
    assert.equal((await checkoutCompleted()).status, 200);
    assert.deepEqual(refunds, []);
    assert.equal(backend.rows("bookings")[0].status, "cancelled");
    assert.equal(backend.rows("booking_payments")[0].payment_status, "refunded", "the refund record must survive");
  } finally {
    backend.uninstall();
  }
});

test("when the booking cannot be re-read, nothing is refunded and Stripe is asked to retry", async () => {
  const backend = setup({ status: "cancelled" });
  backend.beforeRequest = async ({ method, table, params }) =>
    method === "GET" && table === "bookings" && params.get("select") === "status,stripe_payment_intent_id"
      ? "database unavailable"
      : undefined;
  try {
    assert.equal((await paymentSucceeded()).status, 500);
    assert.deepEqual(refunds, []);
  } finally {
    backend.uninstall();
  }
});

test("two different payments for one booking: the first is kept, the second must be refunded", async () => {
  const backend = setup();
  try {
    const admin = getSupabaseAdmin();
    const results = await Promise.all(
      ["pi_first", "pi_second"].map((paymentIntentId) => claimPaidBooking(admin, { bookingId: BOOKING, paymentIntentId })),
    );
    assert.deepEqual(results.map((result) => result.kind).sort(), ["claimed", "refund_required"]);
  } finally {
    backend.uninstall();
  }
});
