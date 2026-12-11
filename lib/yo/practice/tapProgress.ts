export type TapProgress = { position: number; review: number[] };
export const initialTapProgress: TapProgress = { position: 0, review: [] };
export const tapProgressKey = (gameId: string) => "yopratiqo:tap-game:v1:" + gameId;

export function parseTapProgress(raw: string | null, size: number): TapProgress {
  if (!raw || raw.length > 8192) return initialTapProgress;
  try {
    const p = JSON.parse(raw);
    if (p && Array.isArray(p.review) && p.review.length <= size && new Set(p.review).size === p.review.length &&
      p.review.every((n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < size) &&
      Number.isInteger(p.position) && p.position >= 0 && p.position <= size + p.review.length) {
      return { position: p.position, review: p.review };
    }
  } catch { /* A damaged save starts a fresh round. */ }
  return initialTapProgress;
}
