import type { ReactNode } from "react";
import { LearningOwner } from "@/components/yo/LearningOwner";
import "@/components/ui/productExperience.css";
import "@/components/yo/practice/tapGame.css";
import "@/components/yo/guestVisit.css";

export default function YoLayout({ children }: { children: ReactNode }) {
  return <div className="contents font-[family-name:var(--product-font)]"><LearningOwner>{children}</LearningOwner></div>;
}
