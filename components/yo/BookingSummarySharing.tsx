"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import type { YoLocale } from "@/lib/yo/types";
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { suggestPhrases } from "@/lib/yopratiqo/deviceSuggestions";
import { choiceOf, isNothing, NOTHING_CHOSEN, practiceToShare, samePractice, type PracticeChoice, type PracticeOffer, type SharedPractice } from "@/lib/yopratiqo/practiceChoices";
import { forgetPendingShare, isShareWaiting, pendingShare, rememberShare } from "@/lib/yopratiqo/practiceShare";
import { PRACTICE_COPY, practiceTeacher } from "./practiceCopy";
import { PracticeChooser, PracticeList } from "./PracticeChoices";

/** What the server says is shared, never what this page hopes. */
type State = { language: YoLearningLanguage | null; shared: SharedPractice | null; offer: PracticeOffer | null; confirmed: boolean; consentGranted: boolean; consentRevision: string | null };
type Notice = "not-sent" | "still-shared" | "withdrawn" | null;

/**
 * The learner's own control of what one booking shares: see it, share it, change it, withdraw it.
 * On the confirmation page (`afterBooking`), it says whether the choice made while booking really
 * reached the server, and offers to try again. The booking itself never depends on it.
 */
export function BookingSummarySharing({ bookingId, locale, teacherName, afterBooking = false }: { bookingId: string; locale: YoLocale; teacherName?: string | null; afterBooking?: boolean }) {
  const [open, setOpen] = useState(false);
  const active = open || afterBooking;
  const [state, setState] = useState<State | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [choice, setChoice] = useState<PracticeChoice>(NOTHING_CHOSEN);
  const [choosing, setChoosing] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [round, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = `/api/bookings/${bookingId}/yopratiqo-bridge`;
  const t = PRACTICE_COPY[locale] ?? PRACTICE_COPY.fr, teacher = practiceTeacher(teacherName, locale);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const { data: { session } } = await getSupabaseClient().auth.getSession();
        if (!session) throw new Error();
        const result = await fetch(url + "?locale=" + locale, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store", signal: controller.signal });
        if (!result.ok) throw new Error();
        const current: State = await result.json();
        if (controller.signal.aborted) return;
        // A choice made while booking that the server did not confirm. Only for the person who made it.
        const pending = pendingShare(bookingId, session.user.id);
        if (current.shared) forgetPendingShare();
        // There is something to say about this booking: say it without a tap.
        if (current.shared || pending) setOpen(true);
        if (!current.shared && pending && current.offer) {
          setChoice(pending);
          setNotice("not-sent");
        }
        if (current.offer && current.language) setSuggestions(suggestPhrases(current.language, session.user.id, current.offer.choices));
        setState(current);
      } catch {
        if (controller.signal.aborted) return;
        if (isShareWaiting(bookingId)) setOpen(true);
        setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [active, round, url, locale, bookingId]);

  function reload(next: Notice = null) {
    setFailed(false);
    setState(null);
    setNotice(next);
    refresh(n => n + 1);
  }

  async function save(granted: boolean) {
    if (busy || !state) return;
    // What is on screen, word for word: an expression that is no longer offered was not listed.
    const chosen = { ...choice, phrases: toShare?.phrases ?? [] };
    setBusy(true);
    let saved = false;
    try {
      const { data: { session } } = await getSupabaseClient().auth.getSession();
      if (!session) throw new Error();
      if (granted) rememberShare({ bookingId, owner: session.user.id, choice: chosen });
      const result = await fetch(url, {
        method: "POST", headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ consent_granted: granted, language: state.language, locale, revision: state.offer?.revision, consentRevision: state.consentRevision, ...(granted && chosen) }),
      });
      saved = result.ok;
    } catch { /* The state read again below says what really happened. */ }
    if (saved || !granted) forgetPendingShare();
    if (saved && !granted) setChoice(NOTHING_CHOSEN);
    setChoosing(false);
    setBusy(false);
    reload(saved ? granted ? null : "withdrawn" : granted ? "not-sent" : "still-shared");
  }

  const offer = state?.offer?.modules.length ? state.offer : null, shared = state?.shared ?? null;
  const toShare = offer && practiceToShare(choice, offer);
  // A failed sharing keeps the exact choice on screen, ready to send again.
  const retrying = !shared && notice === "not-sent" && toShare !== null && !choosing && (toShare.goals.length + toShare.phrases.length + toShare.modules.length > 0);
  // An edit that failed leaves the earlier list shared: say so, unless the answer was only lost on the way back.
  const unchanged = shared !== null && notice === "not-sent" && toShare !== null && !samePractice(shared, toShare);
  // After booking, nothing to say to someone who has nothing to share and shared nothing.
  if (afterBooking && !open && !shared && !offer) return null;

  const button = "min-h-11 rounded-xl font-semibold underline underline-offset-4 disabled:opacity-50";
  const body = <div className="space-y-3 py-2" aria-live="polite">
    {failed ? <p>{t.unknown} <button type="button" className={button} onClick={() => reload()}>{t.retry}</button></p> : !state && <p>{t.loading}</p>}
    {state && <>
      {shared && notice === "still-shared" ? <p role="alert">{t.stillShared(teacher)}</p>
        : unchanged ? <p role="alert">{t.unchanged(teacher)}</p>
        : shared ? <p className="font-medium">{state.confirmed ? t.shared(teacher) : t.waiting(teacher)}</p>
          : retrying ? <p role="alert" className="font-medium">{t.notSent(teacher)}</p>
            : notice === "withdrawn" ? <p>{t.withdrawn}</p> : state.consentGranted && <p>{t.legacy}</p>}
      {(shared || retrying) && !choosing ? <>
        <PracticeList practice={shared ?? toShare!} locale={locale} reader="learner" />
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {retrying && <button type="button" className="ds-btn-primary min-h-11" disabled={busy} onClick={() => void save(true)}>{t.retry}</button>}
          {offer && <button type="button" className={button} disabled={busy} onClick={() => { if (shared) setChoice(choiceOf(shared)); setChoosing(true); }}>{t.change}</button>}
        </div>
      </> : offer ? <>
        <p>{t.intro}</p>
        <PracticeChooser key={round} offer={offer} suggestions={suggestions} value={choice} onChange={setChoice} locale={locale} disabled={busy} />
        <p>{t.privacy(teacher)}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <button type="button" className="ds-btn-primary min-h-11 disabled:opacity-50" disabled={busy || !toShare || isNothing({ ...choice, phrases: toShare.phrases })} onClick={() => void save(true)}>{t.share}</button>
          {choosing && <button type="button" className={button} disabled={busy} onClick={() => setChoosing(false)}>{t.cancel}</button>}
        </div>
      </> : <p>{t.empty}</p>}
      {state.consentGranted && !choosing && <button type="button" className={button} disabled={busy} onClick={() => void save(false)}>{t.withdraw}</button>}
    </>}
  </div>;

  return (
    <details className={afterBooking ? "ds-card border border-[var(--p-light-teal-bg)] px-6 py-3 text-sm" : "text-sm"} open={open} onToggle={event => { const now = event.currentTarget.open; if (now !== open) { setOpen(now); if (now) reload(); } }}>
      <summary className="flex min-h-11 cursor-pointer items-center font-medium">{t.title(teacher)}</summary>
      {open && body}
    </details>
  );
}
