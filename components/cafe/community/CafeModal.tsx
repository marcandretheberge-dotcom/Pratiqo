"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./community.module.css";

/** easy: nothing typed can be lost, so a tap outside closes it. */
export function CafeModal({ title, onClose, children, closeLabel, easy = false }: { title: string; onClose: () => void; children: ReactNode; closeLabel: string; easy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus],button,input,select,textarea")?.focus();
    return () => { if (before?.isConnected) before.focus(); };
  }, []);
  return <div className={styles.dialogBackdrop} onPointerDown={event => { if (easy && event.target === event.currentTarget) onClose(); }}>
    <div ref={ref} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={(event) => {
      if (event.key === "Escape") { event.stopPropagation(); onClose(); }
      if (event.key !== "Tab") return;
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]') ?? []);
      const first = items[0]; const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
      <div className={styles.dialogTop}><h2 id={titleId}>{title}</h2><button type="button" className={styles.dialogClose} onClick={onClose} aria-label={closeLabel}>×</button></div>
      {children}
    </div>
  </div>;
}
