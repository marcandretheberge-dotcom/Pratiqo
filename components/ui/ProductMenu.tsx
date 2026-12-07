"use client";

import { Ellipsis } from "lucide-react";
import { useId, type ReactNode } from "react";

/** Secondary navigation shared by the marketplace, Café and learning surfaces. */
export function ProductMenu({ label, children, id, testId }: {
  label: string; children: ReactNode; id?: string; testId?: string;
}) {
  const generated = useId();
  const menuId = id ?? `product-menu-${generated}`;
  return <>
    <button type="button" className="product-menu-trigger" aria-label={label} popoverTarget={menuId}
      data-testid={testId ? `${testId}-button` : undefined}>
      <Ellipsis size={22} aria-hidden="true" />
    </button>
    <nav popover="auto" id={menuId} aria-label={label} className="product-menu-panel" data-testid={testId}
      onClick={event => {
        if (event.target instanceof Element && event.target.closest("a[href]")) event.currentTarget.hidePopover?.();
      }}>
      {children}
    </nav>
  </>;
}
