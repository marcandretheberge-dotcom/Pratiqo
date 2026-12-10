import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function signInWithNativeApple(client: SupabaseClient) {
  if (!(await AppleAuthentication.isAvailableAsync())) {
    throw new Error("Apple sign-in unavailable");
  }
  const nonce = Crypto.randomUUID();
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let credential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: digest,
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ERR_REQUEST_CANCELED") return null;
    throw error;
  }
  if (!credential.identityToken) throw new Error("Apple identity token unavailable");
  const { data, error } = await client.auth.signInWithIdToken({
    provider: "apple", token: credential.identityToken, nonce,
  });
  if (error || !data.session) throw error ?? new Error("Apple session unavailable");
  return data.session;
}
