import "@/components/ui/productExperience.css";
import React from "react";
import { AuthenticatedShell } from "../../components/AuthenticatedShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AuthenticatedShell>{children}</AuthenticatedShell>;
}

