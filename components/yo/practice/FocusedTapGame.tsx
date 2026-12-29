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
  recordings?: Readonly<Record<string, string>>;
  speakModelAfterCue?: boolean;
  deviceVoice?: boolean; passes?: number; audio?: NonNullable<ComponentProps<typeof TapGame>["focus"]>["audio"];
};
export function FocusedTapGame({ focusTitle, startOpen = false, exerciseId = "jeu", passes, audio, recordings, speakModelAfterCue, deviceVoice = false, ...props }: Props) {
  const view = useExerciseView();
  // TapGame supplies a visible cue, selected option or revealed model, never the hidden answer.
  const usePronunciation = (deviceVoice || !!recordings) && !audio;
  const voiceLabel = { fr: "Voix de l’appareil", en: "Device voice", es: "Voz del dispositivo" }[props.locale];
  return <TapGame {...props} focus={{
    label: focusTitle, active: view === null ? startOpen : view === exerciseId, passes,
    speakModelAfterCue: speakModelAfterCue ?? usePronunciation,
    audio: usePronunciation ? (text, hold) => {
      if (!text) return null;
      const path = recordings && Object.hasOwn(recordings, text) ? recordings[text] : undefined;
      if (!path && !deviceVoice) return null;
      return <div data-audio-source={path ? "recording" : "device-preview"}>
        {!path && <small>{voiceLabel}</small>}
        <IntroAudio key={text} text={text} path={path} speechLocale={props.language} locale={props.locale}
          label={path ? text : voiceLabel} recordedOnly={!deviceVoice} onUnavailable={hold}/>
      </div>;
    } : audio,
    open: () => show(exerciseId), close: () => show("intro"),
  }} />;
}
