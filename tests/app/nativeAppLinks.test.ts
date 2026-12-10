import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { GET as appleLinks } from "../../app/.well-known/apple-app-site-association/route";
import { GET as androidLinks } from "../../app/.well-known/assetlinks.json/route";
import { deepLinkTarget } from "../../apps/mobile/src/policy";

test("signed iPhone app claims the same public paths as Android", async () => {
  const response = appleLinks();
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  const [{ appIDs, components }] = (await response.json()).applinks.details;
  assert.deepEqual(appIDs, ["868VR6WN68.ca.pratiqo.app"]);
  const config = createRequire(import.meta.url)("../../apps/mobile/app.config.ts").default;
  const before = process.env.EAS_BUILD_PROFILE;
  try {
    process.env.EAS_BUILD_PROFILE = "testflight";
    const native = config({ config: { name: "test", slug: "test" } });
    assert.deepEqual(native.ios?.associatedDomains, ["applinks:www.pratiqo.ca"]);
    const paths = native.android?.intentFilters?.[0].data;
    assert.ok(Array.isArray(paths));
    assert.deepEqual(components.map((item: {"/": string}) => item["/"]).sort(),
      paths.map((item: {path?: string; pathPrefix?: string}) => item.path ?? item.pathPrefix + "*").sort());
    assert.equal(deepLinkTarget("https://www.pratiqo.ca/yo/checkout", "https://www.pratiqo.ca", false), null);
  } finally {
    if (before === undefined) delete process.env.EAS_BUILD_PROFILE;
    else process.env.EAS_BUILD_PROFILE = before;
  }
});

test("Play association requires a valid signing fingerprint for every entry", async () => {
  const before = process.env.ANDROID_APP_SIGNING_SHA256;
  const example = Array(32).fill("af").join(":");
  try {
    for (const value of ["", "bad", example + ",bad"]) {
      process.env.ANDROID_APP_SIGNING_SHA256 = value;
      const response = androidLinks();
      assert.equal(response.status, 503);
      assert.equal(response.headers.get("cache-control"), "no-store");
    }
    process.env.ANDROID_APP_SIGNING_SHA256 = example;
    const [entry] = await androidLinks().json();
    assert.equal(entry.target.package_name, "ca.pratiqo.app");
    assert.deepEqual(entry.target.sha256_cert_fingerprints, [example.toUpperCase()]);
  } finally {
    if (before === undefined) delete process.env.ANDROID_APP_SIGNING_SHA256;
    else process.env.ANDROID_APP_SIGNING_SHA256 = before;
  }
});
