import Link from "next/link";
import { Trophy } from "lucide-react";
import { rankingCopy } from "@/lib/yo/rankings/copy";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import type { YoInterfaceLocale } from "@/lib/yo/types";

/** Real product destination; no authentication or profile request is made by navigation. */
export function RankingNavLink({ locale, compact = false, className = "" }: { locale: YoInterfaceLocale; compact?: boolean; className?: string }) {
  // pt-BR label (native review: docs/i18n/pt-BR-native-review.md); the rankings page itself falls back to Spanish.
  const label = locale === "pt" ? "Ranking" : rankingCopy[locale].rankings;
  return <Link href={buildYoLocaleHref("/yo/classement", locale)} prefetch={false} aria-label={label} title={label}
    data-testid="yo-ranking-link" className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DEDCC8] bg-[#FAF6E7] px-2.5 py-2 text-xs font-bold text-[#766027] transition-colors hover:bg-[#F4ECCA] focus-visible:outline-2 focus-visible:outline-offset-2 ${className}`}>
    <Trophy size={16} aria-hidden /><span className={compact ? "hidden lg:inline" : ""}>{label}</span>
  </Link>;
}
