import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import index from "../../lib/yo/audio/italianVoiceIndex.json";
import { validateMp3 } from "../../scripts/generate-yopratiqo-audio";

const directory = "public/audio/yo/italian-voice/v1/";
// Pin both the prompt mapping and the bytes independently of the editable index.
const entries = Object.entries(index).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
const fingerprint = createHash("sha256").update(JSON.stringify(entries)).digest("hex");
const approved = new Map<string, string>();
if (fingerprint === "c6805435a86b2c057bc5e134ed3f449bcd496c9709d621c823f5e25a583103d8") {
  for (const [, hash] of entries) approved.set(directory + hash + ".mp3", hash);
}

const originals = new Map<string, Set<string>>();

export function matchesItalianVoiceBytes(file: string, bytes: Buffer): boolean {
  return approved.get(file) === createHash("sha256").update(bytes).digest("hex")
    && validateMp3(bytes).durationSeconds > 0.2;
}

export function hasOnlyItalianVoiceAddition(file: string, base: string): boolean {
  if (!approved.has(file)) return false;
  try {
    let paths = originals.get(base);
    if (!paths) {
      const tree = execFileSync("git", ["ls-tree", "-rz", "--name-only", base, "--", directory], { encoding: "utf8" });
      paths = new Set(tree.split("\0"));
      originals.set(base, paths);
    }
    return !paths.has(file) && lstatSync(file).isFile() && matchesItalianVoiceBytes(file, readFileSync(file));
  } catch {
    return false;
  }
}
