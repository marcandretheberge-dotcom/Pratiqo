"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import styles from "./people.module.css";

export type CafeMenuItem = { label: string; icon?: ReactNode; danger?: boolean; selected?: boolean; disabled?: boolean; onSelect: () => void };
const GAP = 6, EDGE = 8, LIST_WIDTH = 240, CELL = 44;

/**
 * The "…" menu. Fixed to the screen, so a scrolling list never cuts it off. Keep its ancestors free of
 * transform, filter and container queries: they would move a fixed element.
 */
export function CafeMenu({ label, items, icon, row = false, className }: {
  label: string; items: CafeMenuItem[]; icon?: ReactNode; row?: boolean; className?: string;
}) {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const open = !!place, count = items.length;
  const close = useCallback((focus = false) => { setPlace(null); if (focus) trigger.current?.focus(); }, []);
  const measure = useCallback((): CSSProperties => {
    const box = trigger.current!.getBoundingClientRect();
    const width = row ? count * CELL + 12 : LIST_WIDTH, height = (row ? CELL : count * CELL) + 12;
    const left = Math.max(EDGE, Math.min(row ? box.left + box.width / 2 - width / 2 : box.right - width, window.innerWidth - width - EDGE));
    return { left, width, ...((row ? box.top > height + GAP + EDGE : box.bottom + height + GAP > window.innerHeight)
      ? { bottom: window.innerHeight - box.top + GAP } : { top: box.bottom + GAP }) };
  }, [row, count]);
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    const outside = (event: Event) => { if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) close(); };
    // Opening the menu closes the phone keyboard, which resizes and scrolls the page: follow the button.
    const moved = (event: Event) => {
      if (event.type === "scroll" && menu.current?.contains(event.target as Node)) return;
      const box = trigger.current?.getBoundingClientRect();
      if (!box || box.bottom < 0 || box.top > window.innerHeight) close(); else setPlace(measure());
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("wheel", outside, { passive: true });
    document.addEventListener("scroll", moved, true);
    window.addEventListener("resize", moved);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("wheel", outside);
      document.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", moved);
    };
  }, [open, close, measure]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") { event.stopPropagation(); close(true); return; }
    if (event.key === "Tab") { close(); return; }
    const buttons = Array.from(menu.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLElement);
    const next = ["ArrowDown", "ArrowRight"].includes(event.key) ? (index + 1) % buttons.length
      : ["ArrowUp", "ArrowLeft"].includes(event.key) ? (index - 1 + buttons.length) % buttons.length
      : event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : -1;
    if (next >= 0) { event.preventDefault(); buttons[next]?.focus(); }
  };
  return <span className={`${styles.menu} ${className ?? ""}`} data-open={open ? "" : undefined}>
    <button ref={trigger} type="button" className={styles.menuButton} aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => open ? close() : setPlace(measure())}>{icon ?? <MoreHorizontal size={20} />}</button>
    {place && <div ref={menu} role="menu" aria-label={label} className={`${styles.menuList} ${row ? styles.menuRow : ""}`} style={place} onKeyDown={onKeyDown}>
      {items.map(item => <button key={item.label} type="button" role="menuitem" tabIndex={-1} disabled={item.disabled} data-selected={item.selected ? "" : undefined}
        className={item.danger ? styles.menuDanger : undefined} title={row ? item.label : undefined} aria-label={row ? item.label : undefined}
        onClick={() => { close(true); item.onSelect(); }}>{item.icon}{!row && <span>{item.label}</span>}</button>)}
    </div>}
  </span>;
}
