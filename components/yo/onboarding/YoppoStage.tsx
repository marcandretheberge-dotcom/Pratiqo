"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

/** What Yoppo does now. Each gesture plays once, then he returns to rest by himself. Only "thinking" is held. */
export type YoppoMood = "idle" | "greeting" | "encourage" | "thinking" | "joy";
type Stage = {
  readonly mood: YoppoMood;
  play(mood: YoppoMood): void;
  pause(value: boolean): void;
  destroy(): void;
};
type Engine = {
  load(): Promise<HTMLImageElement>;
  createStage(canvas: HTMLCanvasElement, image: HTMLImageElement, options: { view: number[] }): Stage | null;
};
declare global { interface Window { yoYoppo?: Engine } }

const ENGINE = "/voyages/yoppo-live.js";
// The square of the drawing shown by the canvas: left, top, size. The still picture shows the middle of it, without
// the room his raised arms need: see tools/yoppo-live/welcome.mjs and the 120% in yoppoJournal.css.
const VIEW = [-12.5, 0, 1206];

let engine: Promise<Engine> | undefined;
/** The journeys' own engine, fetched once per visit. A failed download can be tried again on the next screen. */
function loadEngine() {
  engine ??= new Promise<Engine>((resolve, reject) => {
    if (window.yoYoppo) return resolve(window.yoYoppo);
    const script = document.createElement("script");
    script.src = ENGINE;
    script.onload = () => window.yoYoppo ? resolve(window.yoYoppo) : reject(new Error("Yoppo cannot move in this browser"));
    script.onerror = () => { script.remove(); reject(new Error("Yoppo's engine did not load")); };
    document.head.append(script);
  }).catch(error => { engine = undefined; throw error; });
  return engine;
}

/** The still picture is always in the page. The moving Yoppo covers it only once he is ready, in the same place. */
export function YoppoStage({ mood, turn, animated, paused, onLive }: {
  mood: YoppoMood; turn: number; animated: boolean; paused: boolean; onLive: (live: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const greeted = useRef(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const surface = canvas.current;
    if (!animated || !surface) return;
    let left = false;
    const show = (value: boolean) => { setLive(value); onLive(value); };
    const start = async () => {
      try {
        const yoppo = await loadEngine(), sheet = await yoppo.load();
        if (left || stage.current) return;
        stage.current = yoppo.createStage(surface, sheet, { view: VIEW });
        if (stage.current) show(true);
      } catch { /* The still picture stays. */ }
    };
    const stop = () => {
      stage.current?.destroy();
      stage.current = null;
      show(false);
    };
    const lost = (event: Event) => { event.preventDefault(); stop(); };
    surface.addEventListener("webglcontextlost", lost);
    surface.addEventListener("webglcontextrestored", start);
    void start();
    return () => {
      left = true;
      surface.removeEventListener("webglcontextlost", lost);
      surface.removeEventListener("webglcontextrestored", start);
      stop();
    };
  }, [animated, onLive]);

  useEffect(() => { stage.current?.pause(paused); }, [live, paused]);

  useEffect(() => {
    const yoppo = stage.current;
    if (!live || !yoppo) return;
    const next = mood === "greeting" && greeted.current ? "idle" : mood;
    greeted.current = true;
    // Several quick answers make one thumb up, not a restless one.
    if (next !== "idle" && yoppo.mood === next) return;
    yoppo.play(next);
  }, [live, mood, turn]);

  return <div className="yj-figure" aria-hidden="true" data-journal-figure data-live={live || undefined}>
    <Image src="/companion/travel/journal/yoppo-idle.webp" width={640} height={640} unoptimized alt=""
      loading="eager" fetchPriority="high" draggable={false}/>
    {animated && <canvas ref={canvas} width={2} height={2}/>}
  </div>;
}
