/** The WebView may have navigated since native queued the session handoff. */
export function nativeSessionScript(
  origin: string,
  detail: { accessToken: string; refreshToken: string; intent: "learner" | "teacher" | null },
): string {
  return `if (window.location.origin === ${JSON.stringify(origin)}) {
    window.dispatchEvent(new CustomEvent("pratiqo:native-auth-session", {detail:${JSON.stringify(detail)}}));
  } true;`;
}
