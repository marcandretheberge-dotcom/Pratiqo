import {
  rateLimitByIp,
  rateLimitGuardResponse,
  type RateLimitOptions,
  type RateLimitResult,
} from "@/lib/rateLimit";

/**
 * Request limits for the YoPratiqo learner progress and booking-sharing routes
 * (roadmap item 3).
 *
 * Each route is limited twice:
 *   • per IP, checked before authentication so unauthenticated floods never
 *     reach Supabase auth;
 *   • per account, checked after authentication with the user id as the key,
 *     over a short and a long window.
 *
 * The limits sit well above normal use: progress is saved when a learner
 * finishes a module, and sharing changes once per appointment.
 * Production fails closed (503) when Redis is unavailable, like every route
 * that uses `rateLimitByIp`.
 */

export type YoRateLimitRoute =
  | "progress-read" | "progress-write" | "bridge-read" | "bridge-write"
  | "tutor-tags-read" | "tutor-tags-write" | "tutor-reviews-read";

type Window = { readonly limit: number; readonly windowSeconds: number };

export const YO_ROUTE_RATE_LIMITS: Record<YoRateLimitRoute, { ip: Window; account: readonly Window[] }> = {
  "progress-read": {
    ip: { limit: 120, windowSeconds: 60 },
    account: [{ limit: 60, windowSeconds: 60 }, { limit: 600, windowSeconds: 3600 }],
  },
  "progress-write": {
    ip: { limit: 120, windowSeconds: 60 },
    account: [{ limit: 30, windowSeconds: 60 }, { limit: 300, windowSeconds: 3600 }],
  },
  "bridge-read": {
    ip: { limit: 120, windowSeconds: 60 },
    account: [{ limit: 30, windowSeconds: 60 }, { limit: 300, windowSeconds: 3600 }],
  },
  "bridge-write": {
    ip: { limit: 60, windowSeconds: 60 },
    account: [{ limit: 10, windowSeconds: 60 }, { limit: 60, windowSeconds: 3600 }],
  },
  // Roadmap item 12: a tutor tags a lesson once; the learner reads the queue while practising.
  "tutor-tags-read": {
    ip: { limit: 120, windowSeconds: 60 },
    account: [{ limit: 30, windowSeconds: 60 }, { limit: 300, windowSeconds: 3600 }],
  },
  "tutor-tags-write": {
    ip: { limit: 60, windowSeconds: 60 },
    account: [{ limit: 10, windowSeconds: 60 }, { limit: 60, windowSeconds: 3600 }],
  },
  "tutor-reviews-read": {
    ip: { limit: 120, windowSeconds: 60 },
    account: [{ limit: 60, windowSeconds: 60 }, { limit: 600, windowSeconds: 3600 }],
  },
};

export type YoRateLimiter = (req: Request, keyPrefix: string, options: RateLimitOptions) => Promise<RateLimitResult>;

/** Per-IP limit. Call before authentication. Returns a 429/503 response or null. */
export async function yoIpRateLimit(
  req: Request,
  route: YoRateLimitRoute,
  limiter: YoRateLimiter = rateLimitByIp,
): Promise<Response | null> {
  const result = await limiter(req, `yo-${route}-ip`, { ...YO_ROUTE_RATE_LIMITS[route].ip });
  return rateLimitGuardResponse(result);
}

/** Per-account limits, keyed by the authenticated user id. Returns a 429/503 response or null. */
export async function yoAccountRateLimit(
  req: Request,
  route: YoRateLimitRoute,
  userId: string,
  limiter: YoRateLimiter = rateLimitByIp,
): Promise<Response | null> {
  for (const window of YO_ROUTE_RATE_LIMITS[route].account) {
    const result = await limiter(req, `yo-${route}-account-${window.windowSeconds}s`, {
      ...window,
      identifier: userId,
    });
    const blocked = rateLimitGuardResponse(result);
    if (blocked) return blocked;
  }
  return null;
}
