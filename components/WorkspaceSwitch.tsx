"use client";

import Link from "next/link";
import { BookOpen, Presentation } from "lucide-react";
import { workspaceLinks, type Side } from "@/lib/auth/workspaces";
import { useLocale } from "@/lib/locale-context";

export function WorkspaceSwitch({ role, side }: { role?: string; side: Side }) {
  const { locale } = useLocale();
  const links = workspaceLinks(role, side);
  if (!links) return null;
  const labels = locale === "fr" ? ["Mes espaces", "Apprendre", "Enseigner"]
    : locale === "es" ? ["Mis espacios", "Aprender", "Enseñar"] : ["My workspaces", "Learn", "Teach"];
  return (
    <nav aria-label={labels[0]} data-testid="workspace-switch"
      className="flex shrink-0 justify-center border-b border-[#e5e9e6] bg-white px-3 py-1.5">
      <div className="grid w-full max-w-sm grid-cols-2 gap-1 rounded-full bg-[#edf3f1] p-1">
        {(["learn", "teach"] as const).map((view, i) => {
          const selected = links.learning === (view === "learn");
          const Icon = view === "learn" ? BookOpen : Presentation;
          const content = <><Icon size={18} aria-hidden />{labels[i+1]}</>;
          const style = "flex min-h-11 items-center justify-center gap-2 rounded-full text-base font-semibold";
          return selected ? (
            <span key={view} aria-current="page" className={style + " bg-[#0c6256] text-white shadow-sm"}>{content}</span>
          ) : (
            <Link key={view} prefetch={false} href={links[view]}
              className={style + " text-[#184940] hover:bg-white focus-visible:outline-2 focus-visible:outline-teal-700"}>
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
