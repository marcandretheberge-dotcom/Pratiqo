/**
 * Roadmap item 3: per-account and per-IP limits on the YoPratiqo progress
 * and booking-sharing routes.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import type { RateLimitOptions, RateLimitResult } from "../../lib/rateLimit";
import {
  YO_ROUTE_RATE_LIMITS,
  yoAccountRateLimit,
  yoIpRateLimit,
  type YoRateLimitRoute,
} from "../../lib/yopratiqo/routeRateLimits";

const REPO_ROOT = process.cwd();
const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8").replace(/\r\n/g, "\n");

type Call = { keyPrefix: string; options: RateLimitOptions };

function recordingLimiter(block?: (call: Call) => RateLimitResult | null) {
  const calls: Call[] = [];
  const limiter = async (_req: Request, keyPrefix: string, options: RateLimitOptions): Promise<RateLimitResult> => {
    const call = { keyPrefix, options };
    calls.push(call);
    return block?.(call) ?? { allowed: true, limit: options.limit, remaining: options.limit - 1, reset: 1_800_000_000 };
  };
  return { calls, limiter };
}

const over = (call: Call): RateLimitResult => ({
  allowed: false, limit: call.options.limit, remaining: 0, reset: 1_800_000_000, retryAfterSeconds: 42,
});

const request = () => new Request("https://www.pratiqo.ca/api/yo/progress", { headers: { "x-forwarded-for": "203.0.113.9" } });
const routes = Object.keys(YO_ROUTE_RATE_LIMITS) as YoRateLimitRoute[];

test("every route has an IP limit and short and long account windows", () => {
  for (const route of routes) {
    const { ip, account } = YO_ROUTE_RATE_LIMITS[route];
    assert.ok(ip.limit > 0 && ip.windowSeconds > 0, route);
    assert.deepEqual(account.map(w => w.windowSeconds), [60, 3600], route);
    assert.ok(account[0].limit < account[1].limit, route);
  }
  assert.ok(YO_ROUTE_RATE_LIMITS["bridge-write"].account[0].limit <= YO_ROUTE_RATE_LIMITS["bridge-read"].account[0].limit);
});

test("IP limit keys on the client IP, not an account", async () => {
  const { calls, limiter } = recordingLimiter();
  assert.equal(await yoIpRateLimit(request(), "progress-write", limiter), null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].keyPrefix, "yo-progress-write-ip");
  assert.equal(calls[0].options.identifier, undefined);
});

test("account limits key on the user id for each window", async () => {
  const { calls, limiter } = recordingLimiter();
  assert.equal(await yoAccountRateLimit(request(), "bridge-write", "user-1", limiter), null);
  assert.deepEqual(calls.map(c => [c.keyPrefix, c.options.identifier, c.options.limit]), [
    ["yo-bridge-write-account-60s", "user-1", 10],
    ["yo-bridge-write-account-3600s", "user-1", 60],
  ]);
});

test("routes do not share counters", async () => {
  const { calls, limiter } = recordingLimiter();
  for (const route of routes) await yoAccountRateLimit(request(), route, "user-1", limiter);
  assert.equal(new Set(calls.map(c => c.keyPrefix)).size, routes.length * 2);
});

test("an exceeded IP limit returns 429 with Retry-After", async () => {
  const { limiter } = recordingLimiter(over);
  const response = await yoIpRateLimit(request(), "bridge-read", limiter);
  assert.equal(response?.status, 429);
  assert.equal(response?.headers.get("Retry-After"), "42");
});

test("an exceeded short window stops before the long window is counted", async () => {
  const { calls, limiter } = recordingLimiter(call => (call.keyPrefix.endsWith("-60s") ? over(call) : null));
  const response = await yoAccountRateLimit(request(), "progress-write", "user-1", limiter);
  assert.equal(response?.status, 429);
  assert.equal(calls.length, 1);
});

test("an exceeded long window also blocks", async () => {
  const { limiter } = recordingLimiter(call => (call.keyPrefix.endsWith("-3600s") ? over(call) : null));
  assert.equal((await yoAccountRateLimit(request(), "progress-read", "user-1", limiter))?.status, 429);
});

test("missing rate-limit infrastructure returns 503", async () => {
  const { limiter } = recordingLimiter(call => ({
    allowed: false, limit: call.options.limit, remaining: 0, reset: 0, retryAfterSeconds: 60, infrastructureUnavailable: true,
  }));
  assert.equal((await yoIpRateLimit(request(), "progress-read", limiter))?.status, 503);
});

test("progress route checks the IP before auth and the account after it", () => {
  const src = read("app/api/yo/progress/route.ts");
  const auth = src.slice(src.indexOf("async function authenticate"), src.indexOf("type AuthFailure"));
  const ip = auth.indexOf("yoIpRateLimit(req, route)");
  const getUser = auth.indexOf("auth.getUser()");
  const account = auth.indexOf("yoAccountRateLimit(req, route, user.id)");
  assert.ok(ip >= 0 && ip < getUser && getUser < account, "IP → getUser → account order");
  assert.match(src, /authenticate\(req, "progress-write"\)/);
  assert.match(src, /authenticate\(req, "progress-read"\)/);
});

test("booking-sharing route checks the IP before auth and the account before the booking lookup", () => {
  const src = read("app/api/bookings/[id]/yopratiqo-bridge/route.ts");
  const ip = src.indexOf("yoIpRateLimit(req, route)");
  const getUser = src.indexOf("auth.getUser()");
  const account = src.indexOf("yoAccountRateLimit(req, route, user.id)");
  const lookup = src.indexOf('.from("bookings")');
  assert.ok(ip >= 0 && ip < getUser && getUser < account && account < lookup, "IP → getUser → account → booking order");
  assert.match(src, /ownedBooking\(req, ctx, "bridge-read"\)/);
  assert.match(src, /ownedBooking\(req, ctx, "bridge-write"\)/);
});
