"use client";

import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { GUEST_WORDS, MISSION_DONE, whenCalm } from "@/lib/yo/guestVisit";
import { guestTold, tellGuest } from "@/lib/yo/learningOwner";
import { stopLessonAudio } from "@/lib/yo/audio/stopLessonAudio";
import type { YoLocale } from "@/lib/yo/types";
import { GuestContext } from "./guestContext";
import { YoCourseSignInLink } from "./YoCourseSignInLink";

type Words = (typeof GUEST_WORDS)[YoLocale];

/** Around every lesson; adds something only without an account (`guest`). See lib/yo/guestVisit.ts for what is said, and when. */
export function GuestVisit({ guest, locale, onEnd, children }: { guest: boolean; locale: YoLocale; onEnd: () => void; children: ReactNode }) {
  const words = GUEST_WORDS[locale];
  const [told, setTold] = useState(guestTold);
  const [open, setOpen] = useState<"offer" | "end" | null>(null);
  // Read or answered in another tab: this one follows.
  useEffect(() => {
    if (!guest) return;
    const follow = () => {
      const { notice, offer } = guestTold(), answered = offer === "done";
      if (notice || answered) setTold(now => ({ notice: now.notice || notice, offer: answered ? "done" : now.offer }));
      if (answered) setOpen(now => now === "offer" ? null : now);
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, [guest]);
  const tell = (change: Partial<typeof told>) => { tellGuest(change); setTold(now => ({ ...now, ...change })); };

  useEffect(() => {
    if (!guest || told.offer) return;
    const done = () => { tellGuest({ offer: "due" }); setTold(now => ({ ...now, offer: "due" })); };
    window.addEventListener(MISSION_DONE, done);
    return () => window.removeEventListener(MISSION_DONE, done);
  }, [guest, told.offer]);
  useEffect(() => {
    if (!guest || told.offer !== "due") return;
    return whenCalm(() => {
      // Already answered in another tab.
      if (guestTold().offer === "done") return setTold(now => ({ ...now, offer: "done" }));
      stopLessonAudio(); setOpen("offer");
    });
  }, [guest, told.offer]);

  const later = () => { tell({ offer: "done", notice: true }); setOpen(null); };
  const [title, text, keep, notNow] = words.offer, [question, warning, yes, no] = words.ask;
  // The lessons keep their place in here: finding out who is learning must not start them again.
  return <GuestContext value={guest ? { words, ask: () => setOpen("end") } : null}>
    {guest && !told.notice && <Notice words={words} onClose={() => tell({ notice: true })} />}
    {children}
    {guest && <footer className="yo-guest-footer">
      <YoCourseSignInLink data-testid="yo-lesson-sign-in">{words.signIn}</YoCourseSignInLink>
      <button type="button" onClick={() => setOpen("end")}>{words.end}</button>
    </footer>}
    {guest && open === "offer" && <Sheet title={title} onClose={later}
      picture={<Image src="/companion/travel/companion-travel-celebrating.png" width={96} height={96} alt="" />}>
      <p>{text}</p>
      <YoCourseSignInLink className="yo-guest-main" onClick={() => tell({ offer: "done", notice: true })}>{keep}</YoCourseSignInLink>
      <button type="button" onClick={later}>{notNow}</button>
    </Sheet>}
    {guest && open === "end" && <Sheet title={question} onClose={() => setOpen(null)}>
      <p>{warning}</p>
      <button type="button" className="yo-guest-main" onClick={onEnd}>{yes}</button>
      <button type="button" onClick={() => setOpen(null)}>{no}</button>
    </Sheet>}
  </GuestContext>;
}

function Notice({ words, onClose }: { words: Words; onClose: () => void }) {
  const box = useRef<HTMLElement>(null), [before, link, after] = words.notice;
  // Lessons that fill the screen leave this much room, so that their buttons stay on it.
  useLayoutEffect(() => {
    const page = document.documentElement, measure = () => page.style.setProperty("--yo-guest-notice", (box.current?.offsetHeight ?? 0) + "px");
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    measure(); if (box.current) watch?.observe(box.current);
    return () => { watch?.disconnect(); page.style.removeProperty("--yo-guest-notice"); };
  }, []);
  return <aside ref={box} className="yo-guest-notice" data-testid="yo-guest-notice">
    <p>{before}<YoCourseSignInLink>{link}</YoCourseSignInLink>{after}</p>
    <button type="button" onClick={onClose}>{words.gotIt}</button>
  </aside>;
}

function Sheet({ title, picture, onClose, children }: { title: string; picture?: ReactNode; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), id = useId();
  useLayoutEffect(() => {
    const dialog = box.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Closing it first gives the focus back to the lesson.
    return () => dialog?.close();
  }, []);
  return <dialog ref={box} className="yo-guest-sheet" aria-labelledby={id} onCancel={event => { event.preventDefault(); onClose(); }}>
    {picture}<h2 id={id}>{title}</h2>{children}
  </dialog>;
}

/** The same choice in the page menus. Nothing for someone signed in. */
export function EndVisitMenuItem() {
  const visit = useContext(GuestContext);
  return visit && <button type="button" className="yo-guest-menu" onClick={event => {
    event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover?.();
    visit.ask();
  }}>{visit.words.end}</button>;
}

/** Instead of the lessons, once the visit has ended. */
export function VisitEnded({ locale }: { locale: YoLocale }) {
  const [title, text, again] = GUEST_WORDS[locale].ended, heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); window.scrollTo(0, 0); }, []);
  // A whole new page: nothing of the previous visit stays in memory.
  return <section className="yo-guest-ended">
    <h1 ref={heading} tabIndex={-1}>{title}</h1><p>{text}</p>
    <a className="yo-guest-main" href={"/yo?lang=" + locale}>{again}</a>
  </section>;
}
