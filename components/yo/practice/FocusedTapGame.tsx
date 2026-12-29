"use client";

import { useSyncExternalStore, type ComponentProps } from "react";
import { IntroAudio } from "../shared/IntroAudio";
import { TapGame } from "./TapGame";

const changed = "yo:exercise-view";
function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("popstate", listener);
  };
}
const snapshot = () => new URLSearchParams(location.search).get("exercice");
export function useExerciseView() {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
function show(view: string) {
  const url = new URL(location.href);
  url.searchParams.set("exercice", view);
  window.history.replaceState(null, "", url);
  window.dispatchEvent(new Event(changed));
}

type Props = Omit<ComponentProps<typeof TapGame>, "focus"> & {
  focusTitle: string; startOpen?: boolean; exerciseId?: string;
  deviceVoice?: boolean; passes?: number; audio?: NonNullable<ComponentProps<typeof TapGame>["focus"]>["audio"];
};
export function FocusedTapGame({ focusTitle, startOpen = false, exerciseId = "jeu", passes, audio, deviceVoice = false, ...props }: Props) {
  const view = useExerciseView();
  // TapGame supplies a visible cue, selected option or revealed model, never the hidden answer.
  const preview = deviceVoice && !audio;
  const voiceLabel = { fr: "Voix de l’appareil", en: "Device voice", es: "Voz del dispositivo" }[props.locale];
  return <TapGame {...props} focus={{
    label: focusTitle, active: view === null ? startOpen : view === exerciseId, passes,
    speakModelAfterCue: preview,
    audio: preview ? (text, hold) => text ? <div data-audio-source="device-preview">
      <small>{voiceLabel}</small>
      <IntroAudio key={text} text={text} speechLocale={props.language} locale={props.locale} label={voiceLabel} onUnavailable={hold}/>
    </div> : null : audio,
    open: () => show(exerciseId), close: () => show("intro"),
  }} />;
}
