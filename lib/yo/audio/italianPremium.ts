import { italianInterestAudioPaths } from "./italianInterestPublished";
import { publishedPremiumAudioPath } from "./premiumPublished";
import index from "./italianVoiceIndex.json";

// The client needs only the exact text keys and hashes. Job evidence stays in docs.
const violetta = new Map(Object.entries(index)
  .filter(([, hash]) => /^[a-f0-9]{64}$/.test(hash))
  .map(([text, hash]) => [text, `/audio/yo/italian-voice/v1/${hash}.mp3`] as const));
const shipped = new Set<string>(violetta.values());

export function isItalianVoicePath(path: string) {
  return shipped.has(path);
}

export function italianViolettaPath(text: string): string | undefined {
  const key = text.normalize("NFC").trim();
  const interests = italianInterestAudioPaths();
  return Object.hasOwn(interests, key) ? interests[key] : violetta.get(key);
}

// Reviewed spoken equivalents only. Never fold question marks, accents, prices or names.
const equivalents = new Map([
  ["Dodici.", "dodici"],
  ["Diciotto.", "diciotto"],
]);

export function italianPremiumPath(text: string): string | undefined {
  const key = text.normalize("NFC").trim();
  const exact = italianViolettaPath(key) ?? publishedPremiumAudioPath("it-IT", key);
  const equivalent = equivalents.get(key);
  return exact ?? (equivalent ? publishedPremiumAudioPath("it-IT", equivalent) : undefined);
}
