import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

import { bookingBridgeLanguage } from "@/lib/yopratiqo/bookingBridgeLanguage";

function ok(name: string): void {
  console.log(`ok - ${name}`);
}

const root = process.cwd();
const bookingModalPath = "components/BookingModal.tsx";

function read(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8").replace(/\r\n/g, "\n");
}

assert.ok(existsSync(path.join(root, bookingModalPath)));

const bookingModal = read(bookingModalPath);

const spanish = { relationship: "self", context_type: "language", target_language: "Espagnol" };
assert.equal(bookingBridgeLanguage(null, spanish, "Langues"), "es");
assert.equal(bookingBridgeLanguage(null, spanish, "Mathématiques"), null);
assert.equal(bookingBridgeLanguage({ discipline: "Japonais" }, spanish), "ja");
assert.equal(bookingBridgeLanguage({ discipline: "Japonais" }, { ...spanish, relationship: "child" }), null);
assert.equal(bookingBridgeLanguage(null, null, "Langues"), null);

// Case 4 — hardcoded false removed
assert.doesNotMatch(
  bookingModal,
  /hasYoPratiqoProgress=\{false\}/,
  "BookingModal must not hardcode hasYoPratiqoProgress={false}",
);
assert.match(
  bookingModal,
  /hasYoPratiqoProgress=\{hasYoPratiqoProgress\}/,
  "BookingModal must bind hasYoPratiqoProgress from state",
);
assert.match(
  bookingModal,
  /fetchBookingModulePreview/,
  "BookingModal must reuse fetchBookingModulePreview",
);
assert.match(bookingModal, /bridgePreview\?\.scope === bookingScope/);
ok("4) hardcoded hasYoPratiqoProgress={false} removed");

// Case 5 — consent remains user-controlled
assert.match(
  bookingModal,
  /\[yoBridgeConsent, setYoBridgeConsent\] = useState\(false\)/,
  "yoBridgeConsent must still default to false independently of progress",
);
assert.doesNotMatch(
  bookingModal,
  /setYoBridgeConsent\(true\)/,
  "progress lookup must not auto-enable consent",
);
ok("5) consent remains opt-in (not auto-enabled when progress exists)");

// Case 6 — server remains summary authority
assert.doesNotMatch(
  bookingModal,
  /summarizeSnapshotsForBridge|buildSafeBookingSummary/,
  "BookingModal must not build teacher summaries client-side",
);
assert.doesNotMatch(
  bookingModal,
  /summary:\s*\{/,
  "BookingModal must not send a client-built summary object",
);
assert.match(
  bookingModal,
  /consent_granted:\s*yoBridgeConsent/,
  "bridge POST must send consent flag only",
);
assert.doesNotMatch(
  bookingModal,
  /summary:\s*null/,
  "summary:null removed — server derives summary on consent",
);
ok("6) server remains authoritative; client sends consent only");

console.log("Booking progress detection passed.");
