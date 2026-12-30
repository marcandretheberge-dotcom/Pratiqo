"use client";

/**
 * YoBookingTeacherBridgeConsent
 *
 * Before booking, a learner can tell this teacher what they want to practise: goals, expressions
 * from their lessons, and the lessons they finished if they wish.
 *
 *   • Optional: it never blocks the booking and never touches checkout or prices.
 *   • Every box starts empty. Ticking shares nothing: only « Partager pour ce cours » agrees, and the
 *     card then shows the exact list. Changing it needs a new yes (`checked`, owned by BookingModal,
 *     starts at false).
 *   • For this booking and this teacher only, readable once the booking is confirmed, and withdrawn
 *     from the learner's booking (`BookingSummarySharing`).
 *   • With no finished module, it says so instead of suggesting something would be shared.
 */

import { useEffect, useId, useRef, useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import type { YoLocale } from "@/lib/yo/types";
import { isNothing, practiceToShare, type PracticeChoice, type PracticeOffer } from "@/lib/yopratiqo/practiceChoices";
import { PRACTICE_COPY, practiceTeacher } from "./practiceCopy";
import { PracticeChooser, PracticeList } from "./PracticeChoices";

const EMPTY_STATE_COPY: Record<YoLocale, { title: string; body: string; status: string }> = {
  fr: {
    title: "Apporter mes progrès YoPratiqo à ce cours",
    body: "Aucun module terminé dans la langue de ce cours pour le moment.",
    status: "Aucun résumé partagé pour l'instant.",
  },
  en: {
    title: "Bring my YoPratiqo progress to this lesson",
    body: "You have no completed modules in the language of this lesson yet.",
    status: "No summary will be shared for now.",
  },
  es: {
    title: "Llevar mi progreso de YoPratiqo a esta clase",
    body: "Aún no has completado módulos en el idioma de esta clase.",
    status: "No se compartirá ningún resumen por ahora.",
  },
};

export type YoBookingTeacherBridgeConsentProps = {
  locale: YoLocale;
  /** The learner's yes to the list below, for this booking. */
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /**
   * Whether the student has any persisted YoPratiqo progress to share.
   * When false, the soft empty state is shown instead of the consent card.
   */
  hasYoPratiqoProgress?: boolean;
  /** As shown publicly on Pratiqo. */
  teacherName?: string | null;
  /** What can be ticked, from the server. */
  offer: PracticeOffer;
  /** Expressions of these lessons to show first, chosen on the learner's device. */
  suggestions: readonly string[];
  choice: PracticeChoice;
  onChoiceChange: (choice: PracticeChoice) => void;
  className?: string;
};

export function YoBookingTeacherBridgeConsent(
  props: YoBookingTeacherBridgeConsentProps,
): React.JSX.Element {
  const locale: YoLocale = (["fr", "en", "es"] as const).includes(props.locale) ? props.locale : "fr";
  const titleId = useId(), title = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  const [declined, setDeclined] = useState(false);
  const step = props.checked ? "share" : declined ? "none" : "choose";
  // The button just pressed is gone: keep the reader's place in the card.
  useEffect(() => { if (moved.current) title.current?.focus(); moved.current = false; }, [step]);

  if (props.hasYoPratiqoProgress !== true) {
    const copy = EMPTY_STATE_COPY[locale];
    return (
      <section
        data-testid="yo-booking-teacher-bridge-empty"
        data-yo-teacher-bridge="booking-empty"
        className={cn(
          "rounded-2xl border border-[#DDF4F1] bg-[#FAFCFB] px-4 py-3 text-sm text-[#0F6E56]/85",
          props.className,
        )}
      >
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-[#0F6E56]" aria-hidden />
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#0F6E56]/70">
              {copy.title}
            </p>
            <p className="mt-1 leading-relaxed">{copy.body}</p>
            <p className="mt-2 text-[11px] font-semibold text-[#0F6E56]/65">{copy.status}</p>
          </div>
        </div>
      </section>
    );
  }

  const copy = PRACTICE_COPY[locale], teacher = practiceTeacher(props.teacherName, locale);
  const decide = (share: boolean, none: boolean) => { moved.current = true; setDeclined(none); props.onCheckedChange(share); };
  return (
    <section
      aria-labelledby={titleId}
      data-testid="yo-booking-teacher-bridge-card"
      data-yo-teacher-bridge="booking-card"
      data-yo-teacher-bridge-share={props.checked ? "true" : "false"}
      className={cn("rounded-2xl border border-[#DDF4F1] bg-[#FAFCFB] p-4 text-sm leading-relaxed text-[#0F4F3F]", props.className)}
    >
      <h4 id={titleId} ref={title} tabIndex={-1} className="text-base font-semibold text-[#0F4F3F] outline-none">
        {step === "share" ? copy.willSee(teacher) : copy.title(teacher)}
      </h4>
      {step === "none" ? <p className="mt-1">{copy.nothing}</p> : step === "share" ? <>
        <div className="mt-3"><PracticeList practice={practiceToShare(props.choice, props.offer)} locale={locale} reader="learner" /></div>
        <p className="mt-4">{copy.withBooking(teacher)}</p>
      </> : <>
        <p className="mb-4 mt-1">{copy.intro}</p>
        <PracticeChooser offer={props.offer} suggestions={props.suggestions} value={props.choice} onChange={props.onChoiceChange} locale={locale} disabled={props.disabled} />
        <p className="mt-5 flex items-start gap-2">
          <ShieldCheck className="mt-1 size-4 shrink-0 text-[#1D9E75]" aria-hidden />
          <span>{copy.privacy(teacher)}</span>
        </p>
        <p className="mt-2 text-xs text-[#0F4F3F]/80">{copy.when(teacher)}</p>
      </>}
      <div className="mt-4 flex flex-wrap gap-2">
        {step === "choose" ? <>
          <button type="button" className="ds-btn-primary min-h-11 disabled:opacity-50" disabled={props.disabled || isNothing(props.choice)} onClick={() => decide(true, false)}>{copy.share}</button>
          <button type="button" className="min-h-11 rounded-xl px-3 font-semibold underline underline-offset-4" disabled={props.disabled} onClick={() => decide(false, true)}>{copy.without}</button>
        </> : <button type="button" className="min-h-11 rounded-xl font-semibold underline underline-offset-4" disabled={props.disabled} onClick={() => decide(false, false)}>{step === "share" ? copy.change : copy.choose}</button>}
      </div>
    </section>
  );
}
