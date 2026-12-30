"use client";

/**
 * YoBookingTeacherBridgeConsent
 *
 * Before booking, a learner can choose to show this teacher what they finished
 * in YoPratiqo. The card shows the exact list first: the teacher receives these
 * names and the language, and nothing else.
 *
 *   • Optional: it never blocks the booking and never touches checkout or prices.
 *   • Unchecked by default (`checked` is owned by BookingModal, which starts at false).
 *   • For this booking and this teacher only, readable once the booking is
 *     confirmed, and withdrawn from the learner's lessons (`BookingSummarySharing`).
 *   • With no finished module, it says so instead of suggesting something would be shared.
 */

import { useId } from "react";
import { Check, ShieldCheck, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { learningLanguages, type YoLearningLanguage } from "@/lib/yo/config/languages";
import { groupStops } from "@/lib/yo/spanish/montevideoStops";
import type { YoLocale } from "@/lib/yo/types";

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

const SHARE_COPY: Record<YoLocale, { title: string; label: (teacher: string) => string; anyone: string; list: string; privacy: string; terms: string }> = {
  fr: {
    title: "Aide ton professeur à préparer ton cours",
    label: teacher => `Partager mes progrès YoPratiqo avec ${teacher} pour cette réservation.`,
    anyone: "ce professeur",
    list: "Ce que tu partagerais",
    privacy: "Tes réponses personnelles et tes résultats restent privés.",
    terms: "C’est facultatif. Ton professeur verra cette liste une fois la réservation confirmée, et tu peux retirer ton accord en tout temps.",
  },
  en: {
    title: "Help your teacher prepare your lesson",
    label: teacher => `Share my YoPratiqo progress with ${teacher} for this booking.`,
    anyone: "this teacher",
    list: "What you would share",
    privacy: "Your personal answers and your results stay private.",
    terms: "This is optional. Your teacher will see this list once the booking is confirmed, and you can withdraw your consent at any time.",
  },
  es: {
    title: "Ayuda a tu profesor a preparar tu clase",
    label: teacher => `Compartir mi progreso de YoPratiqo con ${teacher} para esta reserva.`,
    anyone: "este profesor",
    list: "Lo que compartirías",
    privacy: "Tus respuestas personales y tus resultados siguen siendo privados.",
    terms: "Es opcional. Tu profesor verá esta lista cuando la reserva esté confirmada, y puedes retirar tu consentimiento en cualquier momento.",
  },
};

export type YoBookingTeacherBridgeConsentProps = {
  locale: YoLocale;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /**
   * Whether the student has any persisted YoPratiqo progress to share.
   * When false, the soft empty state is shown instead of the consent card.
   */
  hasYoPratiqoProgress?: boolean;
  /** The language of this lesson: only its modules are listed and shared. */
  language: YoLearningLanguage;
  /** As shown publicly on Pratiqo. */
  teacherName?: string | null;
  /** The exact titles the server will share. */
  completedModules?: readonly string[];
  className?: string;
};

export function YoBookingTeacherBridgeConsent(
  props: YoBookingTeacherBridgeConsentProps,
): React.JSX.Element {
  const locale: YoLocale = (["fr", "en", "es"] as const).includes(props.locale) ? props.locale : "fr";
  const checkboxId = useId(), titleId = useId(), detailsId = useId();
  const modules = props.completedModules ?? [];

  if (props.hasYoPratiqoProgress !== true || !modules.length) {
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

  const copy = SHARE_COPY[locale];
  const language = learningLanguages[props.language].name[locale];
  return (
    <section
      aria-labelledby={titleId}
      data-testid="yo-booking-teacher-bridge-card"
      data-yo-teacher-bridge="booking-card"
      data-yo-teacher-bridge-share={props.checked ? "true" : "false"}
      className={cn("rounded-2xl border border-[#DDF4F1] bg-[#FAFCFB] p-4 text-sm leading-relaxed text-[#0F4F3F]", props.className)}
    >
      <h4 id={titleId} className="text-base font-semibold text-[#0F4F3F]">{copy.title}</h4>
      <label
        htmlFor={checkboxId}
        className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-[#BFE3DC] bg-white px-3 py-3"
      >
        <input
          id={checkboxId}
          data-testid="yo-booking-teacher-bridge-checkbox"
          type="checkbox"
          checked={props.checked}
          disabled={props.disabled}
          onChange={event => props.onCheckedChange(event.target.checked)}
          aria-describedby={detailsId}
          className="mt-0.5 size-5 shrink-0 accent-[#0F6E56]"
        />
        <span>{copy.label(props.teacherName?.trim() || copy.anyone)}</span>
      </label>
      <div id={detailsId}>
        <p className="mt-4 text-xs font-semibold text-[#0F4F3F]/80">{copy.list}</p>
        {groupStops(modules).map(({ place, names }) => (
          <div key={place} className="mt-2">
            <p className="font-semibold">{place ? language + " · " + place : language}</p>
            <ul className="mt-1 space-y-1">
              {names.map(name => (
                <li key={name} className="flex items-start gap-2">
                  <Check className="mt-1 size-4 shrink-0 text-[#1D9E75]" aria-hidden />
                  <span>{name}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-4 flex items-start gap-2 font-medium">
          <ShieldCheck className="mt-1 size-4 shrink-0 text-[#1D9E75]" aria-hidden />
          <span>{copy.privacy}</span>
        </p>
        <p className="mt-2 text-xs text-[#0F4F3F]/80">{copy.terms}</p>
      </div>
    </section>
  );
}
