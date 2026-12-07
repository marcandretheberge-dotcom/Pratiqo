"use client";

import { useEffect, useRef, useState } from "react";
import { trackPilotObservation } from "@/lib/analytics/events";
import { matchesLearnerAvailability, type LearnerAvailability } from "@/lib/learnerAvailability";
import { completeLocale, type Locale } from "@/lib/i18n/types";

const choices = ["weekday_day", "weekday_evening", "weekend", "any", "skipped"] as const;
const labels = {
  fr: ["En journée la semaine", "En soirée la semaine", "La fin de semaine", "Peu importe", "Passer"],
  en: ["Weekday daytime", "Weekday evenings", "Weekends", "Any time", "Skip"],
  es: ["Entre semana de día", "Entre semana por la tarde", "Fin de semana", "Cualquier horario", "Omitir"],
};

export function PilotAvailability({ at, slots, complete, locale: interfaceLocale }: {
  at: number; slots: [number, number][]; complete: boolean; locale: Locale;
}) {
  const locale = completeLocale(interfaceLocale);
  const [answered, setAnswered] = useState(false);
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    trackPilotObservation({step:"rd_search_opened"});
  }, []);
  function answer(preference: LearnerAvailability | "skipped") {
    const match = preference !== "skipped" && slots.some(([timestamp, duration]) => {
      const d = new Date(timestamp);
      const date = [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
      return matchesLearnerAvailability(preference, date, d.getHours()*60+d.getMinutes(), duration);
    });
    trackPilotObservation({step:"rd_availability", preference,
      outcome: !complete || preference === "skipped" ? "unknown" : match ? "match" : "no_match",
      searched_at:new Date(at).toISOString(), learner_zone:Intl.DateTimeFormat().resolvedOptions().timeZone});
    setAnswered(true);
  }
  if (answered) return null;
  return <fieldset className="mb-5 rounded-xl border p-4"><legend className="font-semibold">{{
    fr:"Dans les deux prochains jours, quel moment te conviendrait ?",
    en:"In the next two days, what time would work for you?",
    es:"En los próximos dos días, ¿qué horario te convendría?",
  }[locale]}</legend><div className="flex flex-wrap gap-2">{choices.map((value,i) =>
    <button key={value} type="button" className="min-h-11 rounded-lg border px-3" onClick={()=>answer(value)}>{labels[locale][i]}</button>
  )}</div></fieldset>;
}
