"use client";

import { useSyncExternalStore, type ComponentProps } from "react";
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
  passes?: number; audio?: NonNullable<ComponentProps<typeof TapGame>["focus"]>["audio"];
};
export function FocusedTapGame({ focusTitle, startOpen = false, exerciseId = "jeu", passes, audio, ...props }: Props) {
  const view = useExerciseView();
  return <TapGame {...props} focus={{
    label: focusTitle, active: view === null ? startOpen : view === exerciseId, passes, audio,
    open: () => show(exerciseId), close: () => show("intro"),
  }} />;
}
