"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Maximize2, X } from "lucide-react";
import type { YoLocale } from "@/lib/yo/types";
import { stopLessonAudio } from "@/lib/yo/audio/stopLessonAudio";

const labels = {
  fr: ["Quitter le mode concentration", "Reprendre la leçon"],
  en: ["Leave focus mode", "Resume lesson"],
  es: ["Salir del modo concentración", "Retomar la lección"],
} as const;

/** This surface owns presentation only. The course still owns answers, help and navigation. */
export function JourneyLessonFrame({ locale, title, current, total, suspended = false, startOpen = true, children, tools, footer, heading, onExit, exitLabel }: {
  locale: YoLocale; title: string; current: number; total: number; suspended?: boolean; startOpen?: boolean;
  children: ReactNode; tools?: ReactNode; footer?: ReactNode; heading?: string; onExit?: () => void; exitLabel?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null);
  const resume = useRef<HTMLButtonElement>(null), titleId = useId();
  const [paused, setPaused] = useState(!startOpen);
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (typeof el.showModal !== "function" || typeof el.show !== "function" || typeof el.close !== "function") {
      el.setAttribute("open", "");
      return () => el.removeAttribute("open");
    }
    if (paused || suspended) el.show(); else el.showModal();
    return () => el.close();
  }, [paused, suspended]);
  useLayoutEffect(() => { stage.current?.scrollTo?.(0, 0); }, [current, title]);
  useEffect(() => {
    if (paused && startOpen) resume.current?.focus({ preventScroll: true });
  }, [paused, startOpen]);
  function leave() { stopLessonAudio(); if (onExit) onExit(); else setPaused(true); }
  return <>
    {paused && !suspended && <button ref={resume} type="button" className="journey-resume" onClick={() => setPaused(false)}><Maximize2 size={18} aria-hidden/>{labels[locale][1]}</button>}
    <dialog ref={dialog} className="journey-frame" role={paused || suspended ? "region" : undefined} data-journey-mode={paused || suspended ? "inline" : "focus"} aria-label={suspended ? title : undefined} aria-labelledby={suspended ? undefined : titleId}
      onCancel={event => { event.preventDefault(); leave(); }}>
      <header className="journey-bar">
        <button type="button" aria-label={exitLabel ?? labels[locale][0]} onClick={leave}><X size={23} aria-hidden/></button>
        <progress value={current} max={total} aria-label={title}/>
        <span>{current} / {total}</span>
        {tools}
      </header>
      <div className="journey-scroll" ref={stage}><div className="journey-stage">
        {suspended ? null : heading ? <h1 className="journey-label" id={titleId}>{heading}</h1> : <p className="journey-label" id={titleId}>{title}</p>}
        {children}
      </div></div>
      {footer && <footer className="journey-footer">{footer}</footer>}
    </dialog>
  </>;
}
