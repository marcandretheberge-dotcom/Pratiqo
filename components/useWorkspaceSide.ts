"use client";

import { useEffect, useSyncExternalStore } from "react";
import { sideOf, type Side } from "@/lib/auth/workspaces";

const KEY = "pratiqo_side";
const unchanged = () => () => {};
function last(): Side {
  try { return sessionStorage.getItem(KEY) === "learn" ? "learn" : "teach"; } catch { return "teach"; }
}

/** The side a page belongs to; a shared page keeps the side used just before, in this tab. */
export function useWorkspaceSide(path: string | null): Side {
  const own = sideOf(path);
  const kept = useSyncExternalStore(unchanged, last, () => "teach" as const);
  useEffect(() => {
    if (own) try { sessionStorage.setItem(KEY, own); } catch { /* Shared pages then open on the teaching side. */ }
  }, [own]);
  return own ?? kept;
}
