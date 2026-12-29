"use client";

import { useRef, useState } from "react";

/** Keep native seeking and expose the same slowdown on phones without a speed menu. */
export function RailAudio({ clip }: { clip: "ask" | "platform" }) {
  const player = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(1);
  function toggleSpeed() {
    const audio = player.current;
    if (!audio) return;
    const next = audio.playbackRate < 1 ? 1 : 0.78;
    // WebKit needs the duration index when loading at reduced speed. Once playback
    // has started, keep the same source so changing the rate retains the position.
    if (audio.readyState === HTMLMediaElement.HAVE_NOTHING) {
      audio.src = "/practice/it/bologna/" + (next < 1 ? "indexed-" : "") + clip + ".mp3";
    }
    audio.preservesPitch = true;
    audio.defaultPlaybackRate = next;
    audio.playbackRate = next;
  }
  return <div className="flex min-w-0 flex-wrap items-center gap-2">
    <audio ref={player} className="max-w-full" controls preload="none"
      aria-label={clip === "ask" ? "Question au guichet" : "Annonce à la gare"}
      src={"/practice/it/bologna/" + clip + ".mp3"}
      onRateChange={event => setRate(event.currentTarget.playbackRate)} />
    <button type="button" className="min-h-11 rounded-full bg-emerald-50 px-3 text-sm font-semibold text-emerald-950"
      aria-pressed={rate < 1} onClick={toggleSpeed}>
      Ralentir <span aria-hidden>· {rate.toLocaleString("fr-CA")}×</span>
    </button>
  </div>;
}
