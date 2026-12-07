import { productArrivalPath, productForPath, productHome, productReturnPath } from "@/lib/auth/productReturn";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { awardCredit } from "@/lib/credits";
import { sendWelcomeStudent } from "@/lib/email";
import { completeLocale, normalizeLocale } from "@/lib/i18n/types";
import {
  parseAdminLoginEmails,
  resolveProfileRoleOnAuth,
} from "@/lib/auth/admin";
import { buildLoginUrlWithAuthError, resolveRequestCanonicalOrigin } from "@/lib/auth/oauthCallback";
import {
  pendingOnboardingIntentClearCookieHeaders,
  readPendingOnboardingIntentFromCookies,
  resolveAuthCallbackParams,
} from "@/lib/auth/pendingOnboardingIntent";
import { resolveOAuthProfilePatch } from "@/lib/auth/preAuthOnboardingIntent";
import { logAuthFlowDecision } from "@/lib/auth/authFlowDiagnostics";
import { resolveOAuthCallbackRedirect } from "@/lib/auth/oauthCallbackRedirect";
import type { ProfileRole } from "@/lib/auth/postAuthRedirect";
import { ensureTeacherProfileRow } from "@/lib/teachers/ensureTeacherProfileRow";

type AuthCookie = { name: string; value: string; options: Record<string, unknown> };

function applyCookies(response: NextResponse, cookiesToApply: AuthCookie[]): NextResponse {
  for (const { name, value, options } of cookiesToApply) {
    response.cookies.set(name, value, options);
  }
  return response;
}

async function trySendStudentWelcomeOnce(
  admin: ReturnType<typeof getSupabaseAdmin>,
  userId: string,
  email: string,
  displayName: string,
  locale: ReturnType<typeof normalizeLocale>,
) {
  try {
    // Emails are authored in fr/en/es only: pt recipients get the Spanish email.
    await sendWelcomeStudent(email, displayName, completeLocale(locale));
    const { error } = await admin
      .from("profiles")
      .update({ welcome_student_email_sent_at: new Date().toISOString() })
      .eq("id", userId)
      .is("welcome_student_email_sent_at", null);
    if (error) {
      console.error("[auth/callback] welcome_student_email_sent_at update failed", error);
    }
  } catch (e) {
    console.error("[auth/callback] sendWelcomeStudent failed", e);
  }
}

async function applyReferral(
  admin: ReturnType<typeof getSupabaseAdmin>,
  user: { id: string; email?: string },
  refCode: string | null,
) {
  if (!refCode) return;
  try {
    const { data: referrer } = await admin
      .from("profiles")
      .select("id")
      .eq("referral_code", refCode)
      .neq("id", user.id)
      .maybeSingle();

    if (referrer?.id) {
      const { data: updated } = await admin
        .from("profiles")
        .update({ referred_by: referrer.id })
        .eq("id", user.id)
        .is("referred_by", null)
        .select("id");

      if (updated?.length) {
        await awardCredit(
          referrer.id,
          "referral",
          `Parrainage réussi (${user.email ?? "nouvel utilisateur"})`,
          `referral:${user.id}`,
          1,
        );
        await awardCredit(
          user.id,
          "referee_bonus",
          "Bonus de bienvenue — parrainé par un ami",
          `referee:${referrer.id}`,
          1,
        );
      }
    }
  } catch (e) {
    console.error("[auth/callback] referral attribution failed", e);
  }
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const canonicalOrigin = resolveRequestCanonicalOrigin(requestUrl);
  const code = requestUrl.searchParams.get("code");
  const query = requestUrl.searchParams;
  const productHint = productHome(query.get("product"));
  const bareReturn = !query.has("next") && !query.has("intent") && !query.has("role");
  if (!query.has("resumed") && (productHint || (bareReturn && (code || query.has("error"))))) {
    const recovery = new URL("/auth/reprise", canonicalOrigin);
    const state = new URLSearchParams();
    if (code) state.set("ticket", code);
    if (productHint) state.set("product", productHint.slice(1));
    for (const key of ["attempt", "ref"]) {
      const value = query.get(key);
      if (value) state.set(key, value);
    }
    recovery.hash = state.toString();
    return NextResponse.redirect(recovery, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  const cookieStore = await cookies();
  const callbackState = resolveAuthCallbackParams(requestUrl, cookieStore);
  const { next, ref: refCode, intent } = callbackState;
  const product = productReturnPath(next);
  const pendingIntentCookie = readPendingOnboardingIntentFromCookies(cookieStore);

  logAuthFlowDecision("callback", {
    stage: "ingress",
    host: requestUrl.hostname,
    origin: requestUrl.origin,
    canonicalOrigin,
    intent: intent ?? "none",
    next: product ? productForPath(product) : next,
    pendingIntentCookie: pendingIntentCookie ?? "none",
    hasCode: Boolean(code),
  });

  if (!code) {
    const loginUrl = buildLoginUrlWithAuthError(canonicalOrigin, {
      authError: "missing_code",
      intent,
      next: product ?? (intent ? next : null),
    });
    return NextResponse.redirect(loginUrl);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    const loginUrl = buildLoginUrlWithAuthError(canonicalOrigin, {
      authError: "config",
      intent,
      next: product ?? (intent ? next : null),
    });
    return NextResponse.redirect(loginUrl);
  }

  const authCookies: AuthCookie[] = [];
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const c of cookiesToSet) {
          authCookies.push(c);
        }
      },
    },
  });

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    console.error("[auth/callback] exchangeCodeForSession failed", {
      stage: "exchange",
      host: requestUrl.hostname,
      pathname: requestUrl.pathname,
      hasCode: true,
      hasSession: false,
      message: exchangeError.message,
      code: "code" in exchangeError ? String(exchangeError.code) : "unknown",
    });
    const loginUrl = buildLoginUrlWithAuthError(canonicalOrigin, {
      authError: "session",
      intent,
      next: product ?? (intent ? next : null),
    });
    return applyCookies(NextResponse.redirect(loginUrl), authCookies);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.error("[auth/callback] exchange succeeded but no user session", {
      stage: "session-missing",
      host: requestUrl.hostname,
      pathname: requestUrl.pathname,
      hasCode: true,
      hasSession: false,
    });
    const loginUrl = buildLoginUrlWithAuthError(canonicalOrigin, {
      authError: "session",
      intent,
      next: product ?? (intent ? next : null),
    });
    return applyCookies(NextResponse.redirect(loginUrl), authCookies);
  }

  const admin = getSupabaseAdmin();
  if (product) {
    // Insert-only makes concurrent marketplace onboarding and existing profiles authoritative.
    const { error } = await admin.from("profiles").upsert({
      id: user.id,
      email: user.email,
      name: user.user_metadata?.full_name ?? null,
      role: resolveProfileRoleOnAuth({ existingRole: null, signUpRoleParam: null, email: user.email }),
    }, { onConflict: "id", ignoreDuplicates: true });
    if (error) {
      console.error("[auth/callback] product profile initialization failed", error.code);
      return NextResponse.redirect(buildLoginUrlWithAuthError(canonicalOrigin, { authError: "profile", next: product }));
    }
    await applyReferral(admin, user, refCode);
    return applyCookies(NextResponse.redirect(new URL(productArrivalPath(product), canonicalOrigin)), authCookies);
  }

  const preferredLocale = normalizeLocale(
    cookieStore.get("pratiqo-locale")?.value ?? (user.user_metadata?.locale as string | undefined),
  );
  try {
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        locale: preferredLocale,
      },
    });
  } catch (err) {
    console.warn("[auth/callback] locale metadata update failed", err);
  }

  const { data: existingProfile } = await admin
    .from("profiles")
    .select("role, teacher_onboarding_complete, companion_chosen, welcome_student_email_sent_at, dashboard")
    .eq("id", user.id)
    .maybeSingle();

  const adminLoginEmails = parseAdminLoginEmails(process.env.ADMIN_LOGIN_EMAILS);
  const intentPatch = resolveOAuthProfilePatch({
    intent,
    existingRole: (existingProfile as { role?: string } | null)?.role,
    existingDashboard: (existingProfile as { dashboard?: unknown } | null)?.dashboard,
  });

  const resolvedRole = intentPatch
    ? intentPatch.role
    : resolveProfileRoleOnAuth({
        existingRole: (existingProfile as { role?: string } | null)?.role,
        signUpRoleParam: null,
        email: user.email,
        adminLoginEmails,
      });

  const profileUpsert: Record<string, unknown> = {
    id: user.id,
    email: user.email,
    name: (user.user_metadata?.full_name as string) || (existingProfile as { name?: string } | null)?.name || null,
    updated_at: new Date().toISOString(),
    role: resolvedRole,
  };

  if (intentPatch) {
    profileUpsert.dashboard = intentPatch.dashboard;
  }

  if (!existingProfile) {
    profileUpsert.companion_chosen = false;
  }

  const { error: upsertErr } = await admin.from("profiles").upsert(profileUpsert, { onConflict: "id" });

  if (upsertErr) {
    console.error("[auth/callback] profile upsert failed", upsertErr);
  }

  if (resolvedRole === "teacher") {
    const ensured = await ensureTeacherProfileRow(admin, user.id, {
      name: profileUpsert.name as string | null | undefined,
      photo_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
    });
    if (ensured.error) {
      console.error("[auth/callback] ensureTeacherProfileRow failed", ensured.error);
    }
  }

  const { data: profile, error: readErr } = await admin
    .from("profiles")
    .select("role, teacher_onboarding_complete, companion_chosen, dashboard, student_onboarding_consent_completed_at, student_onboarding_consent_version")
    .eq("id", user.id)
    .single();

  if (readErr || !profile) {
    console.error("[auth/callback] profile read failed", readErr);
    const redirectRole: ProfileRole =
      resolvedRole === "admin" ? "admin" : resolvedRole === "teacher" ? "teacher" : "student";
    const redirectPath = resolveOAuthCallbackRedirect({
      intent,
      next,
      role: redirectRole,
      profile: null,
    });
    logAuthFlowDecision("callback", {
      stage: "profile-read-fallback",
      origin: requestUrl.origin,
      intent: intent ?? "none",
      next,
      redirect: redirectPath,
      profileRowPresent: false,
      profileRole: redirectRole,
      pendingIntentCookie: pendingIntentCookie ?? "none",
    });
    const response = NextResponse.redirect(new URL(redirectPath, canonicalOrigin));
    return applyCookies(response, [...authCookies, ...pendingOnboardingIntentClearCookieHeaders()]);
  }

  await applyReferral(admin, user, refCode);

  const profileRole = (profile as { role?: string }).role;
  const redirectRole =
    intentPatch?.role ??
    (profileRole === "admin" ? "admin" : profileRole === "teacher" ? "teacher" : "student");
  if (profileRole === "student" && user.email) {
    const welcomeSentAt = (existingProfile as { welcome_student_email_sent_at?: string | null } | null)
      ?.welcome_student_email_sent_at;
    if (!welcomeSentAt) {
      const displayName = (user.user_metadata?.full_name as string) || user.email.split("@")[0] || "toi";
      void trySendStudentWelcomeOnce(admin, user.id, user.email, displayName, preferredLocale);
    }
  }

  const profileForRedirect = profile as {
    teacher_onboarding_complete?: boolean | null;
    companion_chosen?: boolean | null;
    dashboard?: unknown;
  };

  const postAuthRole = redirectRole as ProfileRole;

  const redirectPath = resolveOAuthCallbackRedirect({
    intent,
    next,
    role: postAuthRole,
    profile: profileForRedirect,
  });

  logAuthFlowDecision("callback", {
    stage: intent ? "direct-intent" : "direct",
    origin: requestUrl.origin,
    intent: intent ?? "none",
    next,
    redirect: redirectPath,
    profileRowPresent: true,
    profileRole: profileRole ?? "null",
    pendingIntentCookie: pendingIntentCookie ?? "none",
    onboardingRoleConfirmed:
      typeof profileForRedirect.dashboard === "object" &&
      profileForRedirect.dashboard !== null &&
      (profileForRedirect.dashboard as Record<string, unknown>).onboarding_role_confirmed === true,
  });

  const response = NextResponse.redirect(new URL(redirectPath, canonicalOrigin));
  return applyCookies(response, [...authCookies, ...pendingOnboardingIntentClearCookieHeaders()]);
}
