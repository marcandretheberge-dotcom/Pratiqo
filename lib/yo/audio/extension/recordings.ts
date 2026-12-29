/** Match only the authored text in a language's published index. A revision
 * to a name, word, number or punctuation requires its own recording. */
export function recordingFor(index: Readonly<Record<string, string>>, text: string): string | undefined {
  const key = text.normalize("NFC").trim();
  return Object.hasOwn(index, key) ? index[key] : undefined;
}
