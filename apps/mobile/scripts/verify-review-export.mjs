import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const root = new URL("../.expo/review-417/", import.meta.url);
const { fileMetadata } = JSON.parse(readFileSync(new URL("metadata.json", root), "utf8"));
for (const platform of ["android", "ios"]) {
  const path = fileMetadata[platform]?.bundle;
  assert.ok(path?.startsWith(`_expo/static/js/${platform}/`) && !path.includes(".."), platform);
  const bytes = readFileSync(new URL(path, root));
  assert.ok(bytes.includes("https://mobile-review.invalid"), `${platform}: missing CI origin`);
  assert.ok(bytes.includes("disabled-in-isolated-preview"), `${platform}: missing isolation sentinel`);
  assert.ok(!/https:\/\/[\w-]+\.supabase\.co/i.test(bytes.toString("latin1")), `${platform}: unexpected hosted Supabase URL`);
  console.log(platform, "isolated export verified:", createHash("sha256").update(bytes).digest("hex"));
}
