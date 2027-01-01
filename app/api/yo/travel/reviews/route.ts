import { yoIpRateLimit } from "@/lib/yopratiqo/routeRateLimits";
import { travelAccount, travelReply as reply } from "@/lib/yo/trips/travelAccount";
import { reviewRequest, validReviews } from "@/lib/yo/trips/reviewExchange";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  try {
    const ipLimit = await yoIpRateLimit(req, "progress-write");
    if (ipLimit) return ipLimit;
    const input = await reviewRequest(req);
    if (!input) return reply(400);
    const access = await travelAccount(req, input.scope, "progress-write");
    if (access instanceof Response) return access;
    const { destination, changes } = input;
    const { scope } = access;
    if (access.consentRequired) return reply(428, { scope, destination, cards: [], consentRequired: true });
    const { id, admin } = access;
    const { data: cards, error } = await admin.rpc("yo_journey_reviews_exchange", {
      p_user_id: id, p_destination: destination, p_changes: changes,
    });
    if (error || !validReviews(cards, 1)) return reply(503);
    return reply(200, { destination, scope, cards });
  } catch {
    return reply(503);
  }
}
