"use client";

import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { StudentDashboard } from "@/components/StudentDashboard";
import { StudentOnboardingConsentGate } from "@/components/student/StudentOnboardingConsentGate";
import { learnerReady } from "@/lib/auth/workspaces";
import { useLocale } from "@/lib/locale-context";

export default function LearnPage() {
  const { profile } = useAuth();
  const { locale } = useLocale();
  if (profile?.role !== "teacher") return null;
  if (learnerReady(profile)) return <StudentDashboard />;
  if (profile.companion_chosen) return <StudentOnboardingConsentGate product="learn" />;
  const copy = locale === "fr"
    ? ["Que veux-tu apprendre ?", "Tes cours comme élève restent privés. Ton profil professionnel et tes disponibilités ne changent pas.", "Choisir mon compagnon"]
    : locale === "es"
    ? ["¿Qué quieres aprender?", "Tus clases como estudiante son privadas. Tu perfil profesional y tu disponibilidad no cambian.", "Elegir mi compañero"]
    : ["What would you like to learn?", "Your lessons as a student stay private. Your teaching profile and availability stay as they are.", "Choose my companion"];
  return (
    <section className="mx-auto max-w-lg space-y-5 py-8">
      <GraduationCap className="text-teal-700" size={40} aria-hidden />
      <h1 className="text-2xl font-bold text-teal-950">{copy[0]}</h1>
      <p className="text-base leading-relaxed text-stone-700">{copy[1]}</p>
      <Link href="/student/choose-companion" className="inline-flex min-h-12 items-center gap-3 rounded-full bg-teal-800 px-6 font-semibold text-white">
        {copy[2]} <ArrowRight size={18} aria-hidden />
      </Link>
    </section>
  );
}
