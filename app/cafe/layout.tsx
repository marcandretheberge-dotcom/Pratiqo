import type { ReactNode } from "react";
import "@/components/ui/productExperience.css";

export default function CafeLayout({ children }: { children: ReactNode }) {
  return <div className="contents font-[family-name:var(--product-font)]">{children}</div>;
}
