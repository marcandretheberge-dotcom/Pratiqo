import { yoIpRateLimit } from "@/lib/yopratiqo/routeRateLimits";
import { travelAccount, travelReply as reply } from "@/lib/yo/trips/travelAccount";
import { progressRequest, exchangeProgress } from "@/lib/yo/trips/progressExchange";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  try {
    const ipLimit = await yoIpRateLimit(req, "progress-write");
    if (ipLimit) return ipLimit;
    const input = await progressRequest(req);
    if (!input) return reply(400);
    const access = await travelAccount(req, input.scope, input.progress ? "progress-write" : "progress-read");
    if (access instanceof Response) return access;
    const { destination } = input;
    const { scope } = access;
    if (access.consentRequired) return reply(428, { scope, destination, progress: null, consentRequired: true });
    const { id, admin } = access;
    const progress = await exchangeProgress(destination, input.progress, async (revision, value) => {
      const { data, error } = await admin.rpc("yo_journey_progress_exchange", {
        p_user_id: id, p_destination: destination, p_revision: revision, p_progress: value,
      });
      if (error) throw Error("Progress unavailable");
      return data;
    });
    return reply(200, { destination, scope, progress });
  } catch {
    return reply(503);
  }
}
