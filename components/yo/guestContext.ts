"use client";

import { createContext, useContext } from "react";
import { GUEST_WORDS } from "@/lib/yo/guestVisit";
import type { YoLocale } from "@/lib/yo/types";

type Words = (typeof GUEST_WORDS)[YoLocale];
/** Set by GuestVisit.tsx around every lesson, for someone without an account only. `ask` opens « Terminer ma visite ». */
export const GuestContext = createContext<{ words: Words; ask: () => void } | null>(null);

/** The button that leaves a lesson. Only an account keeps a place for good (`keep`): a guest is told where it goes instead. */
export function useLeaveLabel(locale: YoLocale, to: keyof Words["back"], keep: string): string {
  return useContext(GuestContext) ? GUEST_WORDS[locale].back[to] : keep;
}
