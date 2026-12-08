import "@/components/yo/spanish/spanishPlayer.css";
import type { ReactNode } from "react";
import { CourseExperience } from "@/components/yo/german/CourseExperience";
export default function FoundationLayout({ children }: { children: ReactNode }) {
  return <CourseExperience language="es">{children}</CourseExperience>;
}
