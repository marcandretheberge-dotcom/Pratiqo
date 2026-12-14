// Only the provider sheet reaches this endpoint. Never exchange the code
// here: the verifier cookie is in the initiating in-app browser.
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const attempt = params.get("attempt");
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex",
  };
  if (!attempt || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(attempt) ||
      params.getAll("attempt").length !== 1) {
    return new Response(null, { status: 400, headers });
  }

  const target = new URL("pratiqo://auth/callback");
  target.searchParams.set("attempt", attempt);
  const code = params.get("code");
  if (code && /^[A-Za-z0-9_-]{10,2048}$/.test(code) && params.getAll("code").length === 1 &&
      [...params.keys()].every(key => key === "attempt" || key === "code")) {
    target.searchParams.set("code", code);
  } else {
    target.searchParams.set("error", "invalid_return");
  }
  return new Response(null, { status: 302, headers: { ...headers, Location: target.href } });
}
