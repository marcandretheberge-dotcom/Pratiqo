"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import audioPaths from "@/lib/yo/mandarin/audioPaths.json";
import extension from "@/lib/yo/audio/extension/zh.json";
import { recordingFor } from "@/lib/yo/audio/extension/recordings";
import toneAssets from "@/lib/yo/mandarin/toneAssets.json";
import { L } from "@/lib/yo/mandarin/types";
import type { YoLocale } from "@/lib/yo/types";
import { stopLessonAudio } from "@/lib/yo/audio/stopLessonAudio";
import { indexedPlaybackPath } from "@/lib/yo/audio/indexedPlayback";

export const MANDARIN_AUDIO_STOP = "yo-mandarin-audio-stop";
export function stopMandarinAudio() {
  stopLessonAudio();
}
export function MandarinAudio({
  text,
  locale,
  label,
  tone,
  onHeard,
  onPlaying,
}: {
  text: string;
  locale: YoLocale;
  label?: string;
  tone?: keyof typeof toneAssets;
  onHeard?: () => void;
  onPlaying?: (playing: boolean) => void;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const callbacks = useRef({ onHeard, onPlaying });
  callbacks.current = { onHeard, onPlaying };
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const path = tone ? toneAssets[tone].src : recordingFor(audioPaths, text) ?? recordingFor(extension, text);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    const current = audio.current;
    audio.current = null;
    if (current) {
      current.onended =
        current.onpause =
        current.onerror =
        current.onplaying =
        current.onwaiting =
          null;
      current.pause();
      current.removeAttribute("src");
      current.load();
    }
    setPlaying(false);
    callbacks.current.onPlaying?.(false);
  }, []);
  useEffect(() => {
    const visibility = () => {
      if (document.visibilityState !== "visible") stop();
    };
    window.addEventListener(MANDARIN_AUDIO_STOP, stop);
    window.addEventListener("pagehide", stop);
    window.addEventListener("yo-speech-start", stop);
    window.addEventListener("yo-cinema-open", stop);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener(MANDARIN_AUDIO_STOP, stop);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("yo-speech-start", stop);
      window.removeEventListener("yo-cinema-open", stop);
      document.removeEventListener("visibilitychange", visibility);
      stop();
      setFailed(false);
    };
  }, [stop, text, path]);
  function play() {
    if (audio.current) {
      stop();
      return;
    }
    stopMandarinAudio();
    setFailed(false);
    if (!path) {
      setFailed(true);
      return;
    }
    let current: HTMLAudioElement;
    try {
      current = new Audio(slow ? indexedPlaybackPath(path) : path);
    } catch {
      setFailed(true);
      return;
    }
    audio.current = current;
    current.preload = "none";
    current.playbackRate = slow ? 0.8 : 1;
    current.preservesPitch = true;
    const fail = () => {
      if (audio.current !== current) return;
      stop();
      setFailed(true);
    };
    const arm = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(fail, 15000);
    };
    current.onplaying = () => {
      if (audio.current !== current) return;
      if (timer.current) clearTimeout(timer.current);
      setPlaying(true);
      callbacks.current.onPlaying?.(true);
    };
    // Complete playback, not a click or a loading event, is the listening prerequisite.
    current.onended = () => {
      if (audio.current !== current) return;
      callbacks.current.onHeard?.();
      stop();
    };
    // WebKit may report pause immediately before a natural end. Only cancel
    // an interrupted clip. A stale ended event must not unlock the exercise.
    current.onpause = () => {
      if (audio.current === current && !current.ended) stop();
    };
    current.onerror = fail;
    current.onwaiting = arm;
    arm();
    try {
      void current.play().catch(fail);
    } catch {
      fail();
    }
  }
  if (!path) return <span className="text-sm text-gray-600">{L("Pas d’enregistrement publié pour cette phrase. Lis le texte et le pinyin pour la travailler.", "No published recording for this phrase. Practise with the text and pinyin.", "No hay una grabación publicada de esta frase. Practica con el texto y el pinyin.")[locale]}</span>;
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={play}
        aria-label={`${L("Écouter", "Listen", "Escuchar")[locale]} : ${label ?? text}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-teal-700 px-3 text-sm text-teal-950"
      >
        {playing ? <Square size={16} /> : <Volume2 size={18} />}
        {L("Écouter", "Listen", "Escuchar")[locale]}
      </button>
      <button
        type="button"
        aria-pressed={slow}
        onClick={() => {
          stop();
          setSlow(!slow);
        }}
        className="min-h-11 px-2 text-sm underline"
      >
        {slow ? "0.8×" : "1×"}
      </button>
      <span className="text-xs text-gray-600">
        {tone
          ? L("Voix enregistrée", "Recorded voice", "Voz grabada")[locale]
          : L("Voix IA", "AI voice", "Voz IA")[locale]}
      </span>
      {failed && (
        <span role="status" className="basis-full text-sm text-red-800">
          {
            L(
              "Audio indisponible. Réessaie plus tard ; l’écoute n’est pas validée.",
              "Audio unavailable. Try later; listening has not been validated.",
              "Audio no disponible. Reintenta más tarde; la escucha no está validada.",
            )[locale]
          }
        </span>
      )}
    </span>
  );
}
