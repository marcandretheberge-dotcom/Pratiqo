// The legacy deck ships only these two additions, without the full postcard index.
export const dominicanFirstMission = "Buenas tardes. Me llamo Marc. Quiero practicar la conversación.";
const intro = new Map([
  [dominicanFirstMission, "/audio/yo/practice/es/123.mp3"],
  ["Sí / No", "/audio/yo/practice/es/124.mp3"],
]);
const published = new Set(intro.values());

export function spanishIntroRecording(text: string) {
  return intro.get(text.normalize("NFC").trim());
}

export function isSpanishIntroRecording(path: string) {
  return published.has(path);
}
