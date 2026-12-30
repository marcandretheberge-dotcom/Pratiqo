"use client";

import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { answerOffer, guestOffer, guestSession, openLessons, QUESTION, signedInOwner, type Visit } from "@/lib/yo/learningOwner";
import { useLocale } from "@/lib/locale-context";
import { getYoLocale } from "@/lib/yo/localize";

const site = process.env.NEXT_PUBLIC_SUPABASE_URL;
const never = () => () => {};

/**
 * Every YoPratiqo page is drawn inside this guard. It runs before the lessons
 * read their saves, and closes them when the account changes in this tab,
 * in another one, or when the browser brings back a page from its history.
 * Lessons made without an account join one only after the question below.
 */
export function LearningOwner({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { locale } = useLocale();
  // Runs while the page starts, ahead of every lesson. Repeating it changes nothing.
  const [visit, setVisit] = useState<Visit | null>(() => typeof window === "undefined"
    ? { owner: "", saves: "ready", offer: null } : openLessons(site));
  const [round, setRound] = useState(0);
  // The server cannot know about the question: ask it once the page is awake.
  const awake = useSyncExternalStore(never, () => true, () => false);

  useEffect(() => {
    if (!visit) return;
    const check = () => {
      const now = signedInOwner(document.cookie, site);
      // Close the lessons first, so their last save still belongs to the previous person.
      if (now && now !== visit.owner) return setVisit(null);
      // Answered in another tab.
      try { if (visit.offer && !guestOffer(localStorage, visit.owner, guestSession(document.cookie))) setVisit(null); } catch { /* No storage. */ }
    };
    check();
    // Another tab moving the saves away: check before a lesson here reacts to it.
    window.addEventListener("storage", check, true);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("storage", check, true);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [visit, user?.id]);

  useEffect(() => {
    if (visit) return;
    const frame = requestAnimationFrame(() => { setVisit(openLessons(site)); setRound(value => value + 1); });
    return () => cancelAnimationFrame(frame);
  }, [visit]);

  if (!visit) return null;
  // Lessons follow the language in their address, which can differ from the site's.
  const words = QUESTION[awake ? getYoLocale(new URLSearchParams(location.search).get("lang") ?? locale) : locale];
  if (visit.saves === "full") return <p role="alert" className="mx-auto max-w-xl px-5 py-16 text-lg text-[#214238]">{words.full}</p>;
  if (awake && visit.offer) {
    const [title, text, yes, no] = words[visit.offer.recent ? "recent" : "older"];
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
  return <Fragment key={round}>{children}</Fragment>;
}
