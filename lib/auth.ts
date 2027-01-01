import { productForPath, productReturnPath } from "@/lib/auth/productReturn";
import { clearProductAttempt, rememberProductAttempt } from "@/lib/auth/productOAuthAttempt";
import { getSupabaseClient } from "./supabase";
import { buildOAuthCallbackUrl, resolveOAuthRedirectOrigin } from "@/lib/auth/oauthCallback";
import { markOAuthReturnPending, clearOAuthReturnPending, notifyOAuthReturnChanged } from "@/lib/auth/oauthReturnHandoff";
import { setPendingOnboardingIntentCookie, clearPendingOnboardingIntentCookie } from "@/lib/auth/pendingOnboardingIntent";
import { setPendingTeacherOnboardingCookie, clearPendingTeacherOnboardingCookie } from "@/lib/auth/pendingTeacherIntent";
import type { PreAuthOnboardingIntent } from "@/lib/auth/preAuthOnboardingIntent";
import { CONNEXION_PATH } from "@/lib/auth/preAuthOnboardingIntent";
import { hasTeacherOnboardingIntent } from "@/lib/auth/teacherOnboardingIntent";
import { postPratiqoNativeMessage } from "@/lib/mobile/nativeBridge";
import { accountCallback, authorizeAccount, sharedAccountEnabled } from "@/lib/mobile/sharedAccount";

function setPendingIntentCookiesForAuth(
  redirectPath: string,
  intent?: PreAuthOnboardingIntent | null,
  role?: string | null,
) {
  if (intent) {
    setPendingOnboardingIntentCookie(intent);
    if (intent === "teacher") {
      setPendingTeacherOnboardingCookie(redirectPath);
    }
  } else if (hasTeacherOnboardingIntent(role ?? null, redirectPath)) {
    setPendingTeacherOnboardingCookie(redirectPath);
  }
}

type OAuthLoginOptions = {
  intent?: PreAuthOnboardingIntent;
  /** Public intent query value for OAuth redirect (e.g. `student` alias). */
  intentQuery?: string;
  role?: string;
  referralCode?: string;
  forceAccountSelection?: boolean;
};

async function loginWithOAuthProvider(
  provider: "google" | "apple",
  redirectPath = "/dashboard",
  options?: OAuthLoginOptions,
) {
  const target = productReturnPath(redirectPath);
  if (target) {
    clearOAuthReturnPending();
  } else {
    clearProductAttempt();
    setPendingIntentCookiesForAuth(redirectPath, options?.intent, options?.role);
    markOAuthReturnPending(options?.intent ?? null);
  }

  const shared = sharedAccountEnabled();
  if (!shared &&
    postPratiqoNativeMessage({
      type: "auth.oauth",
      provider,
      intent: options?.intent ?? null,
      forceAccountSelection: options?.forceAccountSelection === true,
    })
  ) {
    return;
  }

  const supabase = getSupabaseClient();
  // Only the initiating WebView has the PKCE verifier and product return.
  const origin = shared ? window.location.origin : resolveOAuthRedirectOrigin();
  const callbackIntent = options?.intentQuery ?? options?.intent;
  let webCallback = buildOAuthCallbackUrl(origin, {
    intent: callbackIntent,
    role: options?.role ?? (options?.intent === "teacher" ? "teacher" : undefined),
    next: redirectPath,
    ref: options?.referralCode,
  });

  if (target) {
    const attempt = rememberProductAttempt(target, options?.referralCode);
    if (attempt) {
      const params = new URLSearchParams({ product: productForPath(target), attempt });
      webCallback = origin + "/auth/callback?" + params;
    } else {
      webCallback = buildOAuthCallbackUrl(origin, { next: target, ref: options?.referralCode });
    }
  }

  const redirectTo = shared ? accountCallback : webCallback;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      ...(provider === "google" && options?.forceAccountSelection
        ? { queryParams: { prompt: "select_account" } }
        : {}),
    },
  });
  if (error) {
    console.error(`${provider} login failed`, error);
    throw error;
  }
  if (!data.url) {
    throw new Error(`${provider} OAuth URL was not returned.`);
  }
  if (shared) return authorizeAccount(data.url, webCallback);
  window.location.assign(data.url);
}

export async function loginWithGoogle(
  redirectPath = "/dashboard",
  options?: OAuthLoginOptions,
) {
  return loginWithOAuthProvider("google", redirectPath, options);
}

export async function loginWithApple(
  redirectPath = "/dashboard",
  options?: OAuthLoginOptions,
) {
  return loginWithOAuthProvider("apple", redirectPath, options);
}

export async function logout(options?: { redirectTo?: string }) {
  clearProductAttempt();
  clearPendingOnboardingIntentCookie();
  clearPendingTeacherOnboardingCookie();
  clearOAuthReturnPending();
  notifyOAuthReturnChanged();

  const supabase = getSupabaseClient();
  // Start local alert revocation before navigation, without delaying logout.
  if (typeof window !== "undefined") window.dispatchEvent(new window.Event("pratiqo:signing-out"));
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Logout failed", error);
    throw error;
  }

  postPratiqoNativeMessage({ type: "auth.logout" });

  if (typeof window !== "undefined") {
    window.location.assign(options?.redirectTo ?? CONNEXION_PATH);
  }
}
