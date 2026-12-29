"use client";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Volume2, Square, Loader2 } from "lucide-react";
import type { YoLocale } from "@/lib/yo/types";
import { stopLessonAudio } from "@/lib/yo/audio/stopLessonAudio";
import { indexedPlaybackPath } from "@/lib/yo/audio/indexedPlayback";
import { beginLessonAudio } from "@/lib/yo/audio/lessonAudioActivity";
import { buildPublicAudioUrl } from "@/lib/yo/audio/audioUrl";
import { L } from "@/lib/yo/shared/types";
import { selectIntroVoice } from "@/lib/yo/shared/releaseChoices";

/** One cancellable playback session. Recordings first; a matching device voice is the fallback.
 * A buffer stall, failed play, hidden page or unmount always releases the pronunciation lock.
 * Neither a play request nor a failed recording counts as listening. */
export function IntroAudio({ text, speechLocale, path, locale, onListen, autoPlay = false, suppressAutoPlay, label, recordedOnly = false, playbackElement, onUnavailable, compact = false }: {
  text: string; speechLocale: string; path?: string; locale: YoLocale; onListen?: () => void; autoPlay?: boolean; suppressAutoPlay?: () => boolean; label?: string; recordedOnly?: boolean;
  playbackElement?: () => HTMLAudioElement; onUnavailable?: () => void; compact?: boolean;
}) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle"), [failed, setFailed] = useState(false), [needsTap, setNeedsTap] = useState(false), [slow, setSlow] = useState(false);
  const cleanup = useRef<(() => void) | null>(null), heard = useRef(onListen);
  const generation = useRef(0);
  useEffect(() => { heard.current = onListen; }, [onListen]);
  const stop = useCallback(() => {
    generation.current++;
    const dispose = cleanup.current; cleanup.current = null;
    dispose?.(); setState("idle");
  }, []);
  useLayoutEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    window.addEventListener("yo-audio-stop", stop); window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("yo-audio-stop", stop); window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", hide);
      // A reused player must not carry the previous question's retry notice.
      stop(); setFailed(false); setNeedsTap(false);
    };
  }, [stop, text, speechLocale, path]);
  // During a tap-driven page transition, a layout effect can still inherit the user's
  // activation. Waiting for rAF (and synthesizing .click()) loses it on iOS Safari.
  // Timer-driven auto-next cannot be guaranteed: show a real tap recovery instead.
  function play(automatic = false) {
    if (cleanup.current) { stop(); return; }
    stopLessonAudio(); setFailed(false); setNeedsTap(false); setState("loading"); const run = generation.current;
    const release = beginLessonAudio();
    let timer: ReturnType<typeof setTimeout> | undefined, mediaCleanup: (() => void) | undefined, voiceCleanup: (() => void) | undefined;
    let disposed = false, counted = false, usingVoice = false;
    const current = () => !disposed && run === generation.current;
    cleanup.current = () => { disposed = true; clearTimeout(timer); mediaCleanup?.(); voiceCleanup?.(); release(); };
    const fail = (blocked = false) => { if (current()) { stop(); onUnavailable?.(); if (blocked || automatic) setNeedsTap(true); else setFailed(true); } };
    const ready = () => {
      if (!current()) return;
      clearTimeout(timer); setState("playing");
      if (!counted) { counted = true; heard.current?.(); }
    };
    const end = () => { if (current()) stop(); };
    const arm = (callback: () => void, delay = 12000) => { clearTimeout(timer); timer = setTimeout(callback, delay); };
    const deviceVoice = () => {
      if (!current() || usingVoice) return;
      if (recordedOnly) { fail(); return; }
      usingVoice = true; mediaCleanup?.(); mediaCleanup = undefined; setState("loading");
      const synth = window.speechSynthesis;
      if (!synth || typeof SpeechSynthesisUtterance === "undefined") { fail(); return; }
      let utterance: SpeechSynthesisUtterance | undefined;
      const speak = () => {
        if (!current() || utterance) return;
        try {
          const voice = selectIntroVoice(synth.getVoices(), speechLocale);
          if (!voice) return;
          utterance = new SpeechSynthesisUtterance(text); utterance.lang = speechLocale; utterance.voice = voice; utterance.rate = slow ? .66 : .85;
          utterance.onstart = ready; utterance.onend = end; utterance.onerror = event => fail(event?.error === "not-allowed");
          // Some iOS voices accept speak() yet never emit onstart after automatic navigation.
          // Offer a real tap promptly instead of leaving the exercise locked for 12 seconds.
          arm(fail, automatic ? 3500 : 9000); synth.speak(utterance);
        } catch { fail(); }
      };
      voiceCleanup = () => { synth.removeEventListener("voiceschanged", speak); if (utterance) { utterance.onstart = null; utterance.onend = null; utterance.onerror = null; try { synth.cancel(); } catch { /* cleanup */ } } };
      synth.addEventListener("voiceschanged", speak); arm(fail, 1800); speak();
    };
    const legacyLocalPath = path?.startsWith("/audio/yo/") && !path.startsWith("/audio/yo/premium");
    const source = legacyLocalPath ? path : path ? buildPublicAudioUrl(path) : null;
    const url = slow && source ? indexedPlaybackPath(source) : source;
    if (!url) { deviceVoice(); return; }
    try {
      const audio = playbackElement ? playbackElement() : new window.Audio(url);
      if (playbackElement) audio.src = url;
      audio.preload = "none"; audio.playbackRate = slow ? .78 : 1; audio.preservesPitch = true;
      const waiting = () => { if (current() && !usingVoice) { setState("loading"); arm(deviceVoice); } };
      const mediaError = () => { if (current() && !usingVoice) deviceVoice(); };
      // At the end WebKit can emit pause before ended. Keep the media source and audio lock until ended.
      const paused = () => { if (!audio.ended) end(); };
      mediaCleanup = () => {
        audio.removeEventListener("playing", ready); audio.removeEventListener("ended", end); audio.removeEventListener("error", mediaError);
        audio.removeEventListener("waiting", waiting); audio.removeEventListener("stalled", waiting); audio.removeEventListener("pause", paused);
        try { audio.pause(); audio.removeAttribute("src"); audio.load(); } catch { /* cleanup */ }
      };
      audio.addEventListener("playing", ready); audio.addEventListener("ended", end); audio.addEventListener("error", mediaError);
      audio.addEventListener("waiting", waiting); audio.addEventListener("stalled", waiting); audio.addEventListener("pause", paused);
      arm(deviceVoice);
      void audio.play().catch(error => {
        if (!current() || usingVoice) return;
        if (error instanceof Error && error.name === "NotAllowedError") fail(true); else deviceVoice();
      });
    } catch { deviceVoice(); }
  }
  // Checked when playback would start, so a device preference read from storage applies from the first question.
  const startAutomatic = useEffectEvent(() => { if (!suppressAutoPlay?.()) play(true); });
  useLayoutEffect(() => {
    if (!autoPlay) return;
    let cancelled = false;
    // A microtask retains the navigation gesture when the new page mounts synchronously.
    // Unlike rAF, it also runs before the browser paints a confusing disabled question.
    queueMicrotask(() => { if (!cancelled) startAutomatic(); });
    return () => { cancelled = true; };
  }, [text, speechLocale, path, autoPlay]);
  const active = state !== "idle";
  const say = (fr: string, en: string, es: string) => L(fr, en, es)[locale];
  const action = active ? say("Arrêter", "Stop", "Detener") : say("Écouter", "Listen", "Escuchar");
  const speedLabel = say("Ralentir", "Slow down", "Más lento");
  return <div className="flex flex-wrap items-center gap-2" data-pronunciation-state={state}>
    <button type="button" onClick={() => play(false)} aria-label={label ? `${action} : ${label}` : say("Écouter le message", "Listen to the message", "Escuchar el mensaje")}
      className={compact ? "inline-grid size-11 place-items-center rounded-full border border-emerald-300 bg-emerald-50 text-emerald-950" : "inline-flex min-h-11 items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 font-semibold text-emerald-950"}>
      {state === "loading" ? <Loader2 size={18} className="motion-safe:animate-spin" aria-hidden/> : active ? <Square size={17} aria-hidden/> : <Volume2 size={20} aria-hidden/>}
      {!compact && action}
    </button>
    <button type="button" aria-pressed={slow} onClick={() => { stop(); setSlow(!slow); }}
      aria-label={compact ? speedLabel : undefined}
      className={compact ? "min-h-11 min-w-11 rounded-full bg-emerald-50 px-1 text-xs font-semibold text-emerald-950" : "min-h-11 px-2 text-sm text-slate-600 underline decoration-dotted underline-offset-4"}>
      {slow ? "0.78×" : "1×"}{!compact && " · " + speedLabel}
    </button>
    {needsTap && <p role="status" className="basis-full text-sm font-medium text-amber-900" data-audio-tap-required>{say("La lecture automatique est bloquée ici. Touche Écouter pour entendre la phrase.", "Automatic playback was blocked. Tap Listen to hear the phrase.", "La reproducción automática está bloqueada. Toca Escuchar para oír la frase.")}</p>}
    {failed && <p role="status" className="basis-full text-sm text-amber-900">{say("Audio indisponible ici. Tu peux réessayer ou lire le message.", "Audio is unavailable here. Try again or read the message.", "Audio no disponible aquí. Puedes reintentar o leer el mensaje.")}</p>}
  </div>;
}
