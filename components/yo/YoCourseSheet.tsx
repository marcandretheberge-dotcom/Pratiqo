"use client";

import { X } from "lucide-react";
import { useId, useRef, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import type { YoLocale } from "@/lib/yo/types";

const subscribe = () => () => {};
const supportsSheet = () => typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal === "function";
const serverSnapshot = () => false;

export function YoCourseSheet({ label, locale, row, children }: {
  label: string;
  locale: YoLocale;
  row: ReactNode;
  children: ReactNode;
}) {
  const enhanced = useSyncExternalStore(subscribe, supportsSheet, serverSnapshot);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; top: number } | null>(null);
  const titleId = useId();

  function startDrag(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" || !event.isPrimary || !window.matchMedia("(max-width: 47.99rem)").matches) return;
    drag.current = { id: event.pointerId, top: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLElement>) {
    if (drag.current?.id !== event.pointerId) return;
    const offset = Math.max(0, event.clientY - drag.current.top);
    dialog.current?.style.setProperty("--yo-sheet-offset", `${offset}px`);
  }

  function finishDrag(event: PointerEvent<HTMLElement>) {
    if (drag.current?.id !== event.pointerId) return;
    const dismiss = event.type === "pointerup" && event.clientY - drag.current.top >= 60;
    drag.current = null;
    dialog.current?.style.removeProperty("--yo-sheet-offset");
    if (dismiss) dialog.current?.close();
  }

  if (!enhanced) return (
    <details name="yo-quick-start-language">
      <summary className="yo-course-row">{row}</summary>
      <div className="yo-course-actions px-4 pb-4">{children}</div>
    </details>
  );

  return (
    <>
      <button type="button" ref={trigger} aria-haspopup="dialog" aria-controls={titleId + "-sheet"}
        className="yo-course-row" onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          dialog.current?.showModal();
        }}>
        {row}
      </button>
      <dialog ref={dialog} id={titleId + "-sheet"} aria-labelledby={titleId} className="yo-course-sheet"
        onClose={() => {
          drag.current = null;
          dialog.current?.style.removeProperty("--yo-sheet-offset");
          // A queued close event can arrive after the learner has selected another row.
          if (document.activeElement === document.body) trigger.current?.focus({ preventScroll: true });
        }}
        onClick={event => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.current?.close();
        }}>
        <div className="yo-sheet-drag" aria-hidden="true" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag}>
          <span />
        </div>
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="min-w-0 break-words text-[1.65rem] font-bold leading-tight tracking-tight">{label}</h2>
          <form method="dialog">
            <button type="submit" className="yo-sheet-close" aria-label={{ fr: "Fermer", en: "Close", es: "Cerrar" }[locale]}>
              <X size={20} aria-hidden="true" />
            </button>
          </form>
        </div>
        <div className="yo-course-actions">{children}</div>
      </dialog>
    </>
  );
}
