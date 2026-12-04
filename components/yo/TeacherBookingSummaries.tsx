"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import type { YoLocale } from "@/lib/yo/types";
import { learningLanguages } from "@/lib/yo/config/languages";
import { BOOKING_BRIDGE_SUMMARY_VERSION, rowToConsentState, type BookingTeacherBridgeRow } from "@/lib/yopratiqo/teacherBridgeBookingPersistence";
import { TeacherLearningInsightCard } from "./TeacherLearningInsightCard";

type Appointment = { id: string; date: string; time: string };

export function TeacherBookingSummaries({ teacherId, studentId, bookings, locale }: {
  teacherId: string; studentId: string; bookings: Appointment[]; locale: YoLocale;
}) {
  const [rows, setRows] = useState<BookingTeacherBridgeRow[]>([]);
  useEffect(() => {
    let active = true;
    let request = 0;
    const db = getSupabaseClient();
    const load = async () => {
      const generation = ++request;
      const { data } = await db.from("booking_yopratiqo_learning_summaries")
        .select("id, booking_id, teacher_id, student_id, consent_granted, consent_granted_at, shared_language, summary_version, summary, updated_at")
        .eq("teacher_id", teacherId).eq("student_id", studentId).in("booking_id", bookings.map(b => b.id))
        .eq("consent_granted", true).eq("summary_version", BOOKING_BRIDGE_SUMMARY_VERSION);
      if (active && generation === request) setRows((data ?? []) as BookingTeacherBridgeRow[]);
    };
    void load();
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [teacherId, studentId, bookings]);

  return <>{bookings.map(booking => {
    const row = rows.find(candidate => candidate.booking_id === booking.id && candidate.student_id === studentId && candidate.teacher_id === teacherId);
    const lang = row?.shared_language;
    if (!row?.consent_granted || !row.summary || !lang || !learningLanguages[lang] || row.summary.discipline !== lang) return null;
    return (
      <section className="space-y-1" key={booking.id}>
        <p className="text-sm font-medium">{booking.date} · {booking.time} · {learningLanguages[lang].name[locale]}</p>
        <TeacherLearningInsightCard locale={locale} insight={{
          id: row.id, generatedAt: row.updated_at, sharedByStudentConsent: true,
          progressSummary: { ...row.summary, courseTitle: learningLanguages[lang].name[locale], consentState: rowToConsentState(row) },
        }} />
      </section>
    );
  })}</>;
}
