export const dynamic = "force-dynamic";

export function GET() {
  const fingerprints = (process.env.ANDROID_APP_SIGNING_SHA256 ?? "")
    .split(",").map(value => value.trim().toUpperCase());
  if (!fingerprints.every(value => /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value))) {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json([{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: "ca.pratiqo.app",
      sha256_cert_fingerprints: [...new Set(fingerprints)],
    },
  }]);
}
