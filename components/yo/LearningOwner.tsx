"use client";

import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabaseClient } from "@/lib/supabase";
import { answerOffer, endVisit, guestOffer, guestSession, openLessons, QUESTION, VISITOR, watchPerson, type Visit } from "@/lib/yo/learningOwner";
import { browserAccount, sendStops, waitingStops } from "@/lib/yo/montevideoAccount";
import { NOTEBOOK_COURSE, VOYAGE_COURSE } from "@/lib/yo/spanish/montevideoStops";
import { useLocale } from "@/lib/locale-context";
import { getYoLocale } from "@/lib/yo/localize";
import { GuestVisit, VisitEnded } from "./GuestVisit";

const site = process.env.NEXT_PUBLIC_SUPABASE_URL;
const never = () => () => {};

/**
 * Every YoPratiqo page is drawn inside this guard. It runs before the lessons
 * read their saves, and closes them when the account changes in this tab,
 * in another one, or when the browser brings back a page from its history,
 * and when a visit without an account ends.
 * Lessons made without an account join one only after the question below.
 */
export function LearningOwner({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { locale } = useLocale();
  // Runs while the page starts, ahead of every lesson. Repeating it changes nothing.
  const [visit, setVisit] = useState<Visit | null>(() => typeof window === "undefined"
    ? { owner: "", person: "", saves: "ready", offer: null } : openLessons(site));
  const [round, setRound] = useState(0);
  const [ended, setEnded] = useState(false);
  // The server cannot know about the question: ask it once the page is awake.
  const awake = useSyncExternalStore(never, () => true, () => false);

  useEffect(() => {
    if (!visit || ended) return;
    // Close the lessons first, so their last save still belongs to the previous person.
    const stop = watchPerson(visit, site, () => setVisit(null));
    if (!visit.offer) return stop;
    // The question was answered in another tab.
    const answered = () => { try { if (!guestOffer(localStorage, visit.owner, guestSession(document.cookie))) setVisit(null); } catch { /* No storage. */ } };
    window.addEventListener("storage", answered); window.addEventListener("focus", answered);
    return () => { stop(); window.removeEventListener("storage", answered); window.removeEventListener("focus", answered); };
  }, [visit, ended, user?.id]);

  // The lessons have left the screen by now, so their last save is put away with the others.
  useEffect(() => { if (ended && visit) endVisit(visit, site); }, [ended, visit]);

  useEffect(() => {
    if (visit) return;
    const frame = requestAnimationFrame(() => { setVisit(openLessons(site)); setRound(value => value + 1); });
    return () => cancelAnimationFrame(frame);
  }, [visit]);

  // The French voyage is a page apart that cannot renew a sign-in: send here what it could not.
  useEffect(() => {
    if (!visit?.owner || visit.owner === VISITOR) return;
    const send = () => {
      for (const course of [NOTEBOOK_COURSE, VOYAGE_COURSE] as const) {
        if (!waitingStops(localStorage, visit.owner, course).length) continue;
        void sendStops(browserAccount(async () => {
          const { data: { session } } = await getSupabaseClient().auth.getSession();
          return session && { owner: session.user.id, token: session.access_token };
        }, site), course).catch(() => { /* Offline: still waiting on the device. */ });
      }
    };
    try { send(); } catch { /* No storage. */ }
    window.addEventListener("online", send);
    return () => window.removeEventListener("online", send);
  }, [visit]);

  if (!visit) return null;
  // Lessons follow the language in their address, which can differ from the site's.
  const language = awake ? getYoLocale(new URLSearchParams(location.search).get("lang") ?? locale) : locale, words = QUESTION[language];
  if (ended) return <VisitEnded locale={language} />;
  if (visit.saves === "full") return <p role="alert" className="mx-auto max-w-xl px-5 py-16 text-lg text-[#214238]">{words.full}</p>;
  if (awake && visit.offer) {
    const [title, text, yes, no] = words.question;
    const answer = (add: boolean) => { answerOffer(visit, add, site); setVisit(null); };
    const button = "min-h-12 rounded-xl border-2 border-[#166254] px-5 py-3 text-base font-semibold text-[#166254] hover:bg-[#e0f6ef] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#166254]";
    return <section aria-labelledby="learner-question" className="mx-auto grid max-w-xl gap-4 px-5 py-14 text-[#214238]">
      <h1 id="learner-question" className="text-3xl font-bold leading-tight">{title}</h1>
      <p className="text-lg">{text}</p>
      {user?.id === visit.owner && user.email ? <p className="break-words text-base">{words.account}<strong>{user.email}</strong></p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" className={button} onClick={() => answer(true)}>{yes}</button>
        <button type="button" className={button} onClick={() => answer(false)}>{no}</button>
      </div>
      <p className="text-base">{words.note}</p>
    </section>;
  }
  const lessons = <Fragment key={round}>{children}</Fragment>;
  return <GuestVisit guest={awake && visit.owner === VISITOR && !user} locale={language} onEnd={() => setEnded(true)}>{lessons}</GuestVisit>;
}
