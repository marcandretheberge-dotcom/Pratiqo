export type TapProgress = { position: number; review: number[]; firstTry: number; helped: number; answered: boolean };
export const initialTapProgress: TapProgress = { position: 0, review: [], firstTry: 0, helped: 0, answered: false };
export const tapProgressKey = (gameId: string) => "yopratiqo:tap-game:v1:" + gameId;

export function parseTapProgress(raw: string | null, size: number): TapProgress {
  if (!raw || raw.length > 8192) return initialTapProgress;
  try {
    const p = JSON.parse(raw);
    if (p && Array.isArray(p.review) && p.review.length <= size && new Set(p.review).size === p.review.length &&
      p.review.every((n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < size) &&
      Number.isInteger(p.position) && p.position >= 0 && p.position <= size + p.review.length) {
      const count = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= size;
      // Older saves recorded misses but not scores. Only completed first-pass rounds count.
      const passed = Math.min(p.position, size);
      const firstTry = count(p.firstTry) ? p.firstTry : passed - p.review.filter((index: number) => index < passed).length;
      return { position: p.position, review: p.review, firstTry, helped: count(p.helped) ? p.helped : 0, answered: p.answered === true };
    }
  } catch { /* A damaged save starts a fresh round. */ }
  return initialTapProgress;
}
