import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminContactLink } from "@/components/admin/AdminMessageLinks";
import { listAdminBookings } from "@/lib/admin/bookingPaymentOperations";
import { ADMIN_COMMAND_CENTER_MODULES } from "@/lib/admin/overview";
import { adminComposeHref, contactProfileId } from "@/lib/admin/profileContact";

const booking = "10000000-0000-4000-8000-000000000001";
const student = "10000000-0000-4000-8000-000000000002";
const teacher = "10000000-0000-4000-8000-000000000003";
const listing = "10000000-0000-4000-8000-000000000004";

test("the admin entry opens the inbox and compose links contain only IDs", () => {
  const inbox = ADMIN_COMMAND_CENTER_MODULES.find((m) => m.id === "support");
  assert.equal(inbox?.href, "/admin/messages");
  assert.equal(inbox?.status, "ready");
  assert.equal(adminComposeHref(student), `/admin/messages?recipient=${student}`);
  assert.equal(adminComposeHref(teacher, booking), `/admin/messages?recipient=${teacher}&booking=${booking}`);
  assert.equal(adminComposeHref(null, booking), null);
  assert.equal(adminComposeHref("fake@example.invalid"), null);
  assert.equal(adminComposeHref(student, "invalid"), null);
  assert.equal(adminComposeHref(student + "&booking=" + booking), null);
});

test("the private action distinguishes its recipient without exposing their name in the link", () => {
  const name = "Élève exemple";
  const link = renderToStaticMarkup(createElement(AdminContactLink, {
    recipient: student, name, booking, label: "Écrire à l’élève",
  }));
  assert.ok(link.includes('href="/admin/messages?recipient=' + student + '&amp;booking=' + booking + '"'));
  assert.match(link, /Écrire à l’élève/);
  assert.ok(link.includes(name));
  assert.equal(renderToStaticMarkup(createElement(AdminContactLink, {
    recipient: null, name, booking,
  })), "");
});

test("dashboard shortcuts are limited to eligible members", () => {
  const profile = { id: student, role: "student", is_active: true };
  assert.equal(contactProfileId(profile), student);
  assert.equal(contactProfileId(undefined), null);
  for (const change of [
    { role: "admin" }, { role: null }, { role: "unknown" }, { is_active: false },
    { deleted_at: "date" }, { anonymized_at: "date" },
    { deletion_requested_at: "date" }, { deactivated_at: "date" },
  ]) {
    assert.equal(contactProfileId({ ...profile, ...change }), null);
  }
});

async function reservation(teacherUserId: string | null, active: boolean) {
  const tables: Record<string, Record<string, unknown>[]> = {
    bookings: [{
      id: booking, student_id: student, teacher_id: listing, status: "confirmed",
    }],
    profiles: [
      { id: student, role: "student", name: "A", email: "a@example.invalid", is_active: active },
      { id: teacher, role: "teacher", name: "B", email: "b@example.invalid", is_active: active },
    ],
    teachers: [{ id: listing, user_id: teacherUserId }],
    booking_payments: [],
  };
  const source = {
    from(table: string) {
      return {
        select(cols: string) {
          const rows = tables[table].map(row => Object.fromEntries(
            cols.split(",").map(key => [key.trim(), row[key.trim()]]),
          ));
          return {
            order: () => ({ limit: () => ({ data: rows, error: null }) }),
            in: (key: string, ids: string[]) => ({
              data: rows.filter(row => ids.includes(String(row[key]))), error: null,
            }),
          };
        },
      };
    },
  } as unknown as Parameters<typeof listAdminBookings>[0];
  const result = await listAdminBookings(source);
  return result.bookings[0];
}

test("a booking targets a single participant profile, never a teacher listing", async () => {
  const row = await reservation(teacher, true);
  assert.equal(row.studentRecipientId, student);
  assert.equal(row.teacherRowId, listing);
  assert.equal(row.teacherRecipientId, teacher);
  assert.equal(adminComposeHref(row.teacherRecipientId, row.id),
    `/admin/messages?recipient=${teacher}&booking=${booking}`);
  for (const unlinkedId of [null, "10000000-0000-4000-8000-000000000005"]) {
    const missing = await reservation(unlinkedId, true);
    assert.equal(missing.teacherRecipientId, null);
    assert.equal(missing.studentRecipientId, student);
  }
  const inactive = await reservation(teacher, false);
  assert.equal(inactive.teacherRecipientId, null);
  assert.equal(inactive.studentRecipientId, null);
});
