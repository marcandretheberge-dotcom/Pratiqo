"use client";

import Link from "next/link";
import { ChevronRight, Presentation } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { learnerReady } from "@/lib/auth/workspaces";
import { useLocale } from "@/lib/locale-context";

/**
 * Learners get one quiet entry to teaching. The Learn/Teach switch is only
 * for people who already teach, so it never competes with their lessons.
 */
export function BecomeTeacherLink() {
  const { profile } = useAuth();
  const { locale } = useLocale();
  if (profile?.role !== "student" || !learnerReady(profile)) return null;
  const label = locale === "fr" ? "Devenir professeur" : locale === "es" ? "Ser profesor" : "Become a teacher";
  return (
    <Link href="/teach" prefetch={false} data-testid="become-teacher"
      className="flex min-h-[56px] items-center justify-between rounded-2xl px-3 py-3 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700">
      <span className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <Presentation size={18} aria-hidden />
        </span>
        <span className="text-sm font-semibold text-slate-800">{label}</span>
      </span>
      <ChevronRight size={18} className="text-slate-600" aria-hidden />
    </Link>
  );
}
