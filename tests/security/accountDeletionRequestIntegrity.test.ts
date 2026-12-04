import assert from "node:assert/strict";
import { checkLearningRecordDeletion } from "./yoLearningRecordDeletion";
import { requestAccountDeletion } from "../../lib/accountDeletion";
import { POST } from "../../app/api/account/delete-request/route";

const user = "00000000-0000-4000-8000-000000000001";
const originalFetch = globalThis.fetch;
const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const originalAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const originalService = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = "http://deletion-fixture.local";
let profile = { id: user, is_active: true, deactivated_at: null as string | null, deletion_requested_at: null as string | null };
let failCount = false, failProfile = false, failTeacher = false, missingProfile = false;
let profileWrites = 0;
const unavailable = () => Response.json({ message: "fixture private database detail" }, { status: 500 });

async function main() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = base;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-anon";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-service";
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    assert.equal(url.origin, base);
    if (url.pathname === "/auth/v1/user") return Response.json({ id: user, aud: "authenticated", role: "authenticated" });
    if (req.method === "HEAD") {
      if (failCount) return new Response(null, { status: 500 });
      return new Response(null, { status: 200, headers: { "content-range": "*/0" } });
    }
    if (url.pathname.endsWith("/teachers")) {
      assert.equal(url.searchParams.get("user_id"), "eq." + user);
      if (req.method === "GET") return Response.json([]);
      if (failTeacher) return unavailable();
      return new Response(null, { status: 204 });
    }
    assert.ok(url.pathname.endsWith("/profiles"));
    assert.equal(url.searchParams.get("id"), "eq." + user);
    if (req.method === "GET") return Response.json(missingProfile ? [] : [profile]);
    assert.equal(req.method, "PATCH");
    if (failProfile) return unavailable();
    if (url.searchParams.get("deletion_requested_at") === "is.null" && profile.deletion_requested_at !== null) {
      return Response.json([]);
    }
    const patch = await req.json();
    profileWrites++;
    profile = { ...profile, ...patch };
    return Response.json([profile]);
  };
  try {
    failCount = true;
    await assert.rejects(requestAccountDeletion(user), /verification unavailable/);
    assert.equal(profileWrites, 0);
    failCount = false;
    missingProfile = true;
    await assert.rejects(requestAccountDeletion(user), /request unavailable/);
    missingProfile = false;
    failProfile = true;
    await assert.rejects(requestAccountDeletion(user), /request unavailable/);
    assert.equal(profile.deletion_requested_at, null);
    failProfile = false;
    failTeacher = true;
    const response = await POST(new Request(base + "/delete-request", { method: "POST", headers: { Authorization: "Bearer fixture" } }));
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /private database detail/);
    assert.ok(profile.deletion_requested_at, "the recorded request survives a later visibility error");
    const firstMarker = profile.deletion_requested_at;
    failTeacher = false;
    assert.deepEqual(await requestAccountDeletion(user), { activeBookingsPending: false });
    assert.equal(profile.deletion_requested_at, firstMarker, "retry preserves the original request date");
    assert.equal(profile.is_active, false);
    console.log("Account deletion request: failed reads/writes, safe retry, and first-marker preservation passed");
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries({ NEXT_PUBLIC_SUPABASE_URL: originalUrl, NEXT_PUBLIC_SUPABASE_ANON_KEY: originalAnon, SUPABASE_SERVICE_ROLE_KEY: originalService })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
}
void main().then(checkLearningRecordDeletion).catch(error => { console.error(error); process.exitCode = 1; });
