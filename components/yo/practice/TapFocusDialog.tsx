"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export function TapFocusDialog({ label, onClose, ready, children }: { label: string; onClose: () => void; ready: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (!ready) return;
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, [ready]);
  return <dialog ref={ref} aria-label={label} className="yt-focus-dialog"
    onCancel={event => { event.preventDefault(); onClose(); }}>{children}</dialog>;
}
