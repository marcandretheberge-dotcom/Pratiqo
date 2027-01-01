import { createHash } from "node:crypto";

const keyPattern = /^(?:v(?:[1-9]\d?|[1-4]\d{2}|500)|[sp](?:[1-9]|1[0-6])-[0-4]-(?:0|[1-9]\d?)-[01])$/;
const MAX_BYTES = 128 * 1024;
type ReviewRow = [string, number, number, number];
type ReviewBody = { destination: "it" | "uy"; scope?: string; changes: ReviewRow[] };

export const learnerScope = (id: string) =>
  createHash("sha256").update("pratiqo:offline:" + id).digest("hex");

export function validReviews(rows: unknown, minRevision: 0 | 1): rows is ReviewRow[] {
  if (!Array.isArray(rows) || rows.length > 2000) return false;
  const seen = new Set<string>();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 4) return false;
    const [key, revision, box, due] = row;
    if (typeof key !== "string" || !keyPattern.test(key) || seen.has(key) ||
        !Number.isSafeInteger(revision) || revision < minRevision ||
        !Number.isInteger(box) || box < 0 || box > 7 ||
        !Number.isSafeInteger(due) || due < 0 || due > 8e15 || (box === 7) !== (due === 0)) return false;
    seen.add(key);
  }
  return true;
}

// Initial discovery is read-only. Every write must echo the verified scope,
// including after another tab signs out or switches account.
export async function reviewRequest(req: Request): Promise<ReviewBody | null> {
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      Number(req.headers.get("content-length")) > MAX_BYTES || !req.body) return null;
  const reader = req.body.getReader();
  try {
    let size = 0, body = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    const input = JSON.parse(body + decoder.decode());
    if (!input || (input.destination !== "it" && input.destination !== "uy")) return null;
    const fields = Object.keys(input).sort().join();
    if (fields === "destination") return { destination: input.destination, changes: [] };
    if (fields !== "changes,destination,scope" || typeof input.scope !== "string" ||
        !/^[a-f0-9]{64}$/.test(input.scope) || !validReviews(input.changes, 0)) return null;
    return input;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
