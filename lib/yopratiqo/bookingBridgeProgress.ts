import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { progressCatalog } from "./progressCatalog";
import { summarizeSnapshotsForBridge, type ProgressSnapshotRow } from "./progressSnapshotPersistence";

type Snapshot = Pick<ProgressSnapshotRow, "course_id" | "module_id" | "module_title" | "last_activity_at" | "progress_state">;

export function modulePreviewRevision(language: YoLearningLanguage, modules: readonly string[]) {
  return createHash("sha256").update(JSON.stringify([language, [...modules].sort()])).digest("hex");
}

export async function loadBookingProgressSummary(db: SupabaseClient, userId: string, language: YoLearningLanguage) {
  const catalog = await progressCatalog(language);
  // Filter each course against its own module IDs before limiting or counting.
  // This also handles legacy rows whose stored title or assessment tags cannot be trusted.
  const rows = await Promise.all(Array.from(catalog, async ([course, modules]) => {
    const { data, error } = await db.from("yopratiqo_progress_snapshots")
      .select("course_id,module_id,module_title,last_activity_at,progress_state")
      .eq("user_id", userId).eq("course_id", course).eq("progress_state", "completed")
      .in("module_id", [...modules.keys()]);
    if (error) throw new Error("Booking progress unavailable");
    return ((data ?? []) as Snapshot[]).flatMap(row => {
      const title = modules.get(row.module_id);
      if (!title || row.course_id !== course) return [];
      return [{ ...row, canonicalTitle: title.fr, module_title: Object.values(title).includes(row.module_title) ? row.module_title : title.fr }];
    });
  }));
  const latest = rows.flat().sort((a, b) => b.last_activity_at.localeCompare(a.last_activity_at) || a.course_id.localeCompare(b.course_id));
  const seen = new Set<string>();
  const distinct = latest.filter(row => {
    if (seen.has(row.canonicalTitle)) return false;
    seen.add(row.canonicalTitle);
    return true;
  });
  return summarizeSnapshotsForBridge(distinct, language);
}
