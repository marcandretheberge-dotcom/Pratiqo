import type { ReactNode } from "react";
import "@/components/ui/productExperience.css";
import "@/components/yo/practice/tapGame.css";

export default function YoLayout({ children }: { children: ReactNode }) {
  return <div className="contents font-[family-name:var(--product-font)]">{children}</div>;
}
