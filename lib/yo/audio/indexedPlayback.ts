import foundations from "./indexedFoundations.json";

const byDirectory: Readonly<Record<string, Readonly<Record<string, string>>>> = foundations;

/** WebKit can end these legacy MP3s early when starting at reduced speed.
 * Only exact published paths have verified copies with an Info seek frame. */
export function indexedPlaybackPath(path: string): string {
  const split = path.lastIndexOf("/") + 1;
  const files = byDirectory[path.slice(0, split)];
  const name = path.slice(split);
  return files && Object.hasOwn(files, name) ? "/audio/yo/" + files[name] : path;
}
