import { NextResponse } from "next/server";
import { authenticateYoLearner, type SrsAuthResult } from "@/lib/yo/srs/srsRouteAuth";
import { yoAccountRateLimit, yoIpRateLimit } from "@/lib/yopratiqo/routeRateLimits";
import { parseTravelState, travelDestination } from "@/lib/yo/trips/travelAccount";

export const runtime = "nodejs";

/**
 * /api/yo/travel — a signed-in learner's travel points and trip, kept on the server.
 *
 *   • GET  ?destination=it → open the wallet (welcome points once per account,
 *     monthly grants due) and return the balance, the ledger and the trip.
 *   • POST { action: "depart" | "stamp", destination, stop } → one departure or
 *     one stamp, checked and written atomically by the database function.
 *
 * The user id comes from the session token, never from the body. The stop list
 * comes from the server's catalogue (TRAVEL_DESTINATIONS), and every cost is
 * fixed in the database. Nothing here sells points: purchases are credited
 * only by the verified payment webhooks of a later phase.
 *
 * 404 unless YO_TRAVEL_SERVER_ENABLED=true.
 */

const enabled = () => process.env.YO_TRAVEL_SERVER_ENABLED === "true";
const stopPattern = /^[a-z0-9][a-z0-9_-]{0,63}$/;

type Guarded = { response: Response } | { auth: Extract<SrsAuthResult, { ok: true }> };

async function guard(req: Request, route: "travel-read" | "travel-write"): Promise<Guarded> {
  if (!enabled()) return { response: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  const ipLimited = await yoIpRateLimit(req, route);
  if (ipLimited) return { response: ipLimited };
  const auth = await authenticateYoLearner(req);
  if (!auth.ok) return { response: NextResponse.json({ error: auth.error }, { status: auth.status }) };
  const accountLimited = await yoAccountRateLimit(req, route, auth.user.id);
  if (accountLimited) return { response: accountLimited };
  return { auth };
}

const noStore = { headers: { "Cache-Control": "no-store" } };

export async function GET(req: Request): Promise<Response> {
  const guarded = await guard(req, "travel-read");
  if ("response" in guarded) return guarded.response;
  const { auth } = guarded;
  const destination = travelDestination(new URL(req.url).searchParams.get("destination"));
  if (!destination) return NextResponse.json({ error: "Unknown destination" }, { status: 400 });
  const { data, error } = await auth.admin.rpc("yo_travel_open", { p_user_id: auth.user.id, p_destination: destination.id });
  const state = error ? null : parseTravelState(data, destination);
  if (!state) return NextResponse.json({ error: "Travel account unavailable" }, { status: 503 });
  return NextResponse.json(state, noStore);
}

export async function POST(req: Request): Promise<Response> {
  const guarded = await guard(req, "travel-write");
  if ("response" in guarded) return guarded.response;
  const { auth } = guarded;
  const body = await req.json().catch(() => null) as { action?: unknown; destination?: unknown; stop?: unknown } | null;
  const destination = travelDestination(body?.destination);
  const stop = body?.stop;
  if (!destination || typeof stop !== "string" || !stopPattern.test(stop) || (body?.action !== "depart" && body?.action !== "stamp")) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { data, error } = body.action === "depart"
    ? await auth.admin.rpc("yo_travel_depart", { p_user_id: auth.user.id, p_destination: destination.id, p_stops: [...destination.stops], p_stop: stop })
    : await auth.admin.rpc("yo_travel_stamp", { p_user_id: auth.user.id, p_destination: destination.id, p_stop: stop });
  const state = error ? null : parseTravelState(data, destination);
  if (!state) return NextResponse.json({ error: "Travel account unavailable" }, { status: 503 });
  return NextResponse.json(state, noStore);
}
