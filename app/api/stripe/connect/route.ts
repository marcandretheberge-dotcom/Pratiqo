import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { stripe } from "@/lib/stripe";
import {
  TeacherConnectSaveError,
  classifyConnectError,
  classifyTeacherSaveError,
  connectErrorResponseBody,
  type ClassifiedConnectError,
} from "@/lib/payments/connectErrors";
import { logError } from "@/lib/log";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  connectStatusFromStripeAccount,
  summarizeConnectStatus,
  syncTeacherConnectStatus,
} from "@/lib/payments/connect";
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

    const base = publicBase();
    // Fixed internal destination only; never accept an arbitrary redirect URL.
    const returnPath = new URL(req.url).searchParams.get("flow") === "teacher-setup"
      ? "/teacher/setup-payments?setup=1&"
      : "/onboarding?";
    const admin = getSupabaseAdmin();

    // Ensure teacher row exists (id is text; we use user.id as stable string id)
    const [{ data: existingTeacher }, { data: profile }] = await Promise.all([
      admin
      .from("teachers")
      .select("id, stripe_account_id, name, user_id, country_code")
      .eq("user_id", user.id)
        .maybeSingle(),
      admin.from("profiles").select("country_code").eq("id", user.id).maybeSingle(),
    ]);

    const teacherCountryCode =
      (existingTeacher as { country_code?: string | null } | null)?.country_code ??
      (profile as { country_code?: string | null } | null)?.country_code ??
      "";
    if (!isPayoutMarketSupported(teacherCountryCode)) {
      return NextResponse.json(marketNotSupportedPayload(teacherCountryCode), { status: 403 });
    }

    const teacherId = (existingTeacher as { id?: string } | null)?.id ?? user.id;
    const teacherName = (existingTeacher as { name?: string } | null)?.name ?? (user.user_metadata?.full_name as string) ?? "Professeur";

    let stripeAccountId = (existingTeacher as { stripe_account_id?: string | null } | null)?.stripe_account_id ?? null;
    let connectStatus = null;

    if (!stripeAccountId) {
      const account = await stripe.accounts.create({
        type: "express",
        country: "CA",
        email: user.email ?? undefined,
        business_profile: {
          name: teacherName,
        },
        metadata: {
          pratiqo_user_id: user.id,
          pratiqo_teacher_id: teacherId,
        },
      });
      stripeAccountId = account.id;
      connectStatus = summarizeConnectStatus(connectStatusFromStripeAccount(account));

      // Create teacher row if missing, otherwise update connect id
      if (!existingTeacher) {
        const { error: insertErr } = await admin.from("teachers").insert({
          id: teacherId,
          user_id: user.id,
          name: teacherName,
          discipline: "—",
          category: "Musique",
          price_per_lesson: 50,
          bio: "",
          image_url: (user.user_metadata?.avatar_url as string) || "https://picsum.photos/seed/teacher/400/400",
          availability: [],
          location: {},
          is_verified: false,
          teaching_mode: "both",
          languages: [],
          levels: [],
          ...connectStatusFromStripeAccount(account),
        });
        if (insertErr) {
          // The Stripe account now exists but Pratiqo has no record of it.
          // Stop here (no onboarding link) and log the account id so it can be
          // reconciled; the account also carries pratiqo_user_id metadata.
          throw new TeacherConnectSaveError("teacher insert failed after Stripe account creation", {
            stripeAccountId,
            teacherId,
            dbCode: insertErr.code ?? null,
            dbMessage: insertErr.message,
          });
        }
      } else {
        try {
          await syncTeacherConnectStatus(admin, account, { teacherId, userId: user.id });
        } catch (syncErr) {
          throw new TeacherConnectSaveError("teacher Connect sync failed after Stripe account creation", {
            stripeAccountId,
            teacherId,
            dbMessage: syncErr instanceof Error ? syncErr.message : String(syncErr),
          });
        }
      }
    } else {
      const account = await stripe.accounts.retrieve(stripeAccountId);
      connectStatus = await syncTeacherConnectStatus(admin, account, { teacherId, userId: user.id });
    }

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
    return respondWithConnectError("[stripe/connect][POST]", classified);
  }
}

