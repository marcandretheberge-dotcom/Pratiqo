import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

// Some short MPEG-2 mono clips stall in WebKit if played slowly before the
// first normal play. The file named after the original SHA-256 contains
// exactly those packets with one Info frame inserted after any ID3 tag.
export async function indexedRecording(source) {
  const raw = await readFile(source);
  const hash = createHash("sha256").update(raw).digest("hex");
  const audio = await readFile(new URL("../../public/audio/yo/scenario-indexed/" + hash + ".mp3", import.meta.url));
  const offset = raw.toString("ascii", 0, 3) === "ID3" ? 45 : 0;
  const size = audio.length - raw.length;
  const info = audio.subarray(offset, offset + size);
  if (![288, 384].includes(size) || info.toString("ascii", 13, 17) !== "Info" ||
      info.readUInt32BE(21) !== (raw.length - offset) / size ||
      info.readUInt32BE(25) !== audio.length - offset ||
      !raw.subarray(0, offset).equals(audio.subarray(0, offset)) ||
      !raw.subarray(offset).equals(audio.subarray(offset + size))) {
    throw new Error("Mismatched seek index or changed speech packets for " + source);
  }
  return audio;
}
