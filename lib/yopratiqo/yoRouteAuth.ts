import { NextResponse } from "next/server";
import { createClient, type User } from "@supabase/supabase-js";
import { yoAccountRateLimit, yoIpRateLimit, type YoRateLimitRoute } from "./routeRateLimits";

/**
 * Bearer-token authentication for the YoPratiqo tutor-handoff routes, with the
 * same IP-then-account limits as the bridge route. Returns a Response to send
 * back unchanged, or the signed-in user.
 */
export async function authenticateYoRoute(req: Request, route: YoRateLimitRoute): Promise<Response | { user: User }> {
  const ipLimited = await yoIpRateLimit(req, route);
  if (ipLimited) return ipLimited;
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  const supabaseUser = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error } = await supabaseUser.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const accountLimited = await yoAccountRateLimit(req, route, user.id);
  if (accountLimited) return accountLimited;
  return { user };
}
