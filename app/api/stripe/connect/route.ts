import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { stripe } from "@/lib/stripe";
import { provisionConnectAccount } from "@/lib/payments/connectAccountProvisioning";
import {
  createStripeConnectPort,
  createSupabaseConnectAttemptStore,
} from "@/lib/payments/connectProvisioningAdapters";
import { rateLimitByIp, rateLimitGuardResponse } from "@/lib/rateLimit";
import {
  TeacherConnectSaveError,
  classifyConnectError,
  classifyTeacherSaveError,
  connectErrorResponseBody,
  type ClassifiedConnectError,
} from "@/lib/payments/connectErrors";
import { logError } from "@/lib/log";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { syncTeacherConnectStatus } from "@/lib/payments/connect";
import { SITE_URL } from "@/lib/seo/site";
import {
  isPayoutMarketSupported,
  marketNotSupportedPayload,
} from "@/lib/config/markets";

export const runtime = "nodejs";

function trimTrailingSlash(url: string) {
  return url.replace(/\/+$/, "");
}

function publicBase(): string {
  const raw = process.env.APP_BASE_URL?.trim() || process.env.STRIPE_CHECKOUT_BASE_URL?.trim() || SITE_URL;
  return trimTrailingSlash(raw);
}

async function authenticatedUser(req: Request) {
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return { user: null, error: NextResponse.json({ error: "Missing Authorization bearer token." }, { status: 401 }) };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return { user: null, error: NextResponse.json({ error: "Missing Supabase env." }, { status: 500 }) };
  }

  const supabaseUser = createClient(url, anonKey);
  const {
    data: { user },
    error: userErr,
  } = await supabaseUser.auth.getUser(token);
  if (userErr || !user) {
    return { user: null, error: NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }) };
  }

  return { user, error: null };
}

export async function GET(req: Request) {
  try {
    const auth = await authenticatedUser(req);
    if (auth.error) return auth.error;
    const user = auth.user!;

    const admin = getSupabaseAdmin();
    const { data: teacher, error: teacherErr } = await admin
      .from("teachers")
      .select(
        "id, country_code, stripe_account_id, stripe_connect_onboarding_complete, stripe_connect_charges_enabled, stripe_connect_payouts_enabled, stripe_connect_requirements_due, stripe_connect_disabled_reason, stripe_connect_last_synced_at",
      )
      .eq("user_id", user.id)
      .maybeSingle();

    if (teacherErr || !teacher) {
      return NextResponse.json({ error: "Teacher profile not found." }, { status: 404 });
    }

    const teacherCountryCode = (teacher as { country_code?: string | null }).country_code ?? "";
    if (!isPayoutMarketSupported(teacherCountryCode)) {
      return NextResponse.json({
        ...marketNotSupportedPayload(teacherCountryCode),
        stripe_account_id: null,
        canReceivePayments: false,
        stripe_connect_onboarding_complete: false,
        stripe_connect_charges_enabled: false,
        stripe_connect_payouts_enabled: false,
        stripe_connect_requirements_due: [],
        stripe_connect_disabled_reason: "market_not_supported",
        stripe_connect_last_synced_at: null,
      });
    }

    const accountId = (teacher as { stripe_account_id?: string | null }).stripe_account_id?.trim();
    if (!accountId) {
      return NextResponse.json({
        stripe_account_id: null,
        canReceivePayments: false,
        stripe_connect_onboarding_complete: false,
        stripe_connect_charges_enabled: false,
        stripe_connect_payouts_enabled: false,
        stripe_connect_requirements_due: [],
        stripe_connect_disabled_reason: null,
        stripe_connect_last_synced_at: null,
      });
    }

    const account = await stripe.accounts.retrieve(accountId);
    const status = await syncTeacherConnectStatus(admin, account, {
      teacherId: (teacher as { id: string }).id,
      userId: user.id,
    });

    return NextResponse.json(status);
  } catch (e) {
    return respondWithConnectError("[stripe/connect][GET]", classifyConnectError(e));
  }
}

type TeacherConnectRow = {
  id: string;
  stripe_account_id: string | null;
  name: string | null;
  user_id: string | null;
  country_code: string | null;
};

type AdminClient = ReturnType<typeof getSupabaseAdmin>;
type AuthUser = { id: string; email?: string | null; user_metadata?: Record<string, unknown> };

const TEACHER_CONNECT_COLUMNS = "id, stripe_account_id, name, user_id, country_code";

/**
 * Create the minimal teacher row used by Connect onboarding. Runs before any
 * Stripe call. A unique violation means a parallel request created it first,
 * so re-read instead of failing.
 */
async function insertTeacherRowForConnect(admin: AdminClient, user: AuthUser): Promise<TeacherConnectRow> {
  const { data, error } = await admin
    .from("teachers")
    .insert({
      id: user.id,
      user_id: user.id,
      name: (user.user_metadata?.full_name as string | undefined) ?? "Professeur",
      discipline: "—",
      category: "Musique",
      price_per_lesson: 50,
      bio: "",
      image_url: (user.user_metadata?.avatar_url as string | undefined) || "https://picsum.photos/seed/teacher/400/400",
      availability: [],
      location: {},
      is_verified: false,
      teaching_mode: "both",
      languages: [],
      levels: [],
    })
    .select(TEACHER_CONNECT_COLUMNS)
    .single();

  if (!error && data) return data as TeacherConnectRow;

  if (error?.code === "23505") {
    const { data: existing, error: rereadErr } = await admin
      .from("teachers")
      .select(TEACHER_CONNECT_COLUMNS)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!rereadErr && existing) return existing as TeacherConnectRow;
  }

  throw new TeacherConnectSaveError("teacher insert failed before Stripe account creation", {
    userId: user.id,
    dbCode: error?.code ?? null,
    dbMessage: error?.message ?? "no row returned",
  });
}

/**
 * Log the classified error (type / code / requestId reach Sentry as extra data)
 * and return only the safe message + stable code to the browser.
 */
function respondWithConnectError(label: string, classified: ClassifiedConnectError) {
  logError(`${label} ${classified.code}`, classified.log);
  return NextResponse.json(connectErrorResponseBody(classified), { status: classified.status });
}

export async function POST(req: Request) {
  try {
    const auth = await authenticatedUser(req);
    if (auth.error) return auth.error;
    const user = auth.user!;

    // Each call can create a Stripe connected account; cap retries per IP.
    const rl = await rateLimitByIp(req, "stripe-connect-post", { limit: 10, windowSeconds: 600 });
    const rateLimited = rateLimitGuardResponse(rl);
    if (rateLimited) return rateLimited;

    const base = publicBase();
    // Fixed internal destination only; never accept an arbitrary redirect URL.
    const returnPath = new URL(req.url).searchParams.get("flow") === "teacher-setup"
      ? "/teacher/setup-payments?setup=1&"
      : "/onboarding?";
    const admin = getSupabaseAdmin();

    const [teacherRes, profileRes] = await Promise.all([
      admin
        .from("teachers")
        .select("id, stripe_account_id, name, user_id, country_code")
        .eq("user_id", user.id)
        .maybeSingle(),
      admin.from("profiles").select("country_code").eq("id", user.id).maybeSingle(),
    ]);

    // A failed lookup must NEVER be treated as "no teacher / no Stripe
    // account": that is how one teacher ended up with several connected
    // accounts. Stop before calling Stripe.
    if (teacherRes.error) {
      throw new TeacherConnectSaveError("teacher lookup failed", {
        userId: user.id,
        dbCode: teacherRes.error.code ?? null,
        dbMessage: teacherRes.error.message,
      });
    }

    let teacher = teacherRes.data as TeacherConnectRow | null;
    const teacherCountryCode =
      teacher?.country_code ?? (profileRes.data as { country_code?: string | null } | null)?.country_code ?? "";
    if (!isPayoutMarketSupported(teacherCountryCode)) {
      return NextResponse.json(marketNotSupportedPayload(teacherCountryCode), { status: 403 });
    }

    // Make sure the teacher row exists BEFORE touching Stripe, so the
    // account id always has somewhere to be saved.
    if (!teacher) {
      teacher = await insertTeacherRowForConnect(admin, user);
    }

    const teacherId = teacher.id;
    let stripeAccountId = teacher.stripe_account_id?.trim() || null;

    if (!stripeAccountId) {
      // Durable attempt record + frozen idempotency key/params + recovery and
      // Stripe reconciliation. See lib/payments/connectAccountProvisioning.ts.
      const provisioned = await provisionConnectAccount(
        {
          store: createSupabaseConnectAttemptStore(admin),
          stripe: createStripeConnectPort(stripe),
          now: () => new Date(),
          newId: () => randomUUID(),
          onOrphan: (details) => logError("[stripe/connect][POST] orphan connected account", details),
        },
        { userId: user.id, teacherId, email: user.email ?? null },
      );
      stripeAccountId = provisioned.accountId;
    }

    const account = await stripe.accounts.retrieve(stripeAccountId);
    const connectStatus = await syncTeacherConnectStatus(admin, account, { teacherId, userId: user.id });

    const accountLink = await stripe.accountLinks.create({
      account: stripeAccountId,
      type: "account_onboarding",
      refresh_url: `${base}${returnPath}stripe=refresh`,
      return_url: `${base}${returnPath}stripe=success`,
    });

    return NextResponse.json({ url: accountLink.url, stripe_account_id: stripeAccountId, connect_status: connectStatus });
  } catch (e: unknown) {
    const classified =
      e instanceof TeacherConnectSaveError ? classifyTeacherSaveError(e) : classifyConnectError(e);
    // classifyConnectError also maps provisioning errors (store failure,
    // concurrent attempt, unreconciled attempt) to safe codes.
    return respondWithConnectError("[stripe/connect][POST]", classified);
  }
}

