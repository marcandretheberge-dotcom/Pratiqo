import { useSyncExternalStore } from "react";

/**
 * "Read instead of listening", remembered on this device.
 *
 * A learner who turns it on in practice keeps the written phrase on every
 * following listening question, and those questions no longer start audio
 * on their own. Each question that shows the text is still recorded as
 * assisted, exactly as when the learner taps the button on that question.
 * Assessments never apply it automatically.
 */
export const READ_INSTEAD_KEY = "yo.read-instead-of-listen.v1";
const CHANGE_EVENT = "yo-read-instead-change";

export function readInsteadPreferred(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(READ_INSTEAD_KEY) === "1";
  } catch {
    return false;
  }
}

export function setReadInsteadPreferred(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(READ_INSTEAD_KEY, "1");
    else window.localStorage.removeItem(READ_INSTEAD_KEY);
  } catch {
    /* Storage unavailable: the choice applies to this question only. */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => { if (event.key === READ_INSTEAD_KEY || event.key === null) onChange(); };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(CHANGE_EVENT, onChange); window.removeEventListener("storage", onStorage); };
}

/** The device preference; false on the server so hydration matches. */
export function useReadInsteadPreferred(): boolean {
  return useSyncExternalStore(subscribe, readInsteadPreferred, () => false);
}
