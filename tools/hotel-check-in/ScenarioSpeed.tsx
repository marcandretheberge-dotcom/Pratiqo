import { useState, type RefObject } from "react";
import type { Locale } from "../../lib/yo/scenarios/practice";

const labels = { fr: "Ralentir", en: "Slow down", es: "Más lento" };

/** Keep the pace for this mission. A speed change never restarts an answer or opens its listening gate. */
export function useScenarioSpeed(player: RefObject<HTMLAudioElement | null>, locale: Locale) {
  const [rate, setRate] = useState(1);
  const slow = rate !== 1;
  function toggle() {
    const next = slow ? 1 : 0.78;
    if (player.current) player.current.playbackRate = next;
    setRate(next);
  }
  const speedControl = <button type="button" className="scenario-speed" aria-pressed={slow}
    aria-label={labels[locale]} onClick={toggle}>
    {slow ? "0.78×" : "1×"} · {labels[locale]}
  </button>;
  return { rate, speedControl };
}
