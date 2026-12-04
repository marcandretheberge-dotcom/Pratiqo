"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import type { CourseCatalog } from "@/lib/yo/italian/course/courseTypes";
import { findCourseReviewId } from "@/lib/yo/review/courseRegistry";
import { stopLessonAudio } from "@/lib/yo/audio/stopLessonAudio";
import { SRS_OUTBOX_EVENT } from "@/lib/yo/srs/outbox";
import { fetchAccountDue, flushSrsPending, readSrsPending, submitAccountReview, type AccountDue, type DueItem } from "@/lib/yo/srs/srsClientSync";
import type { YoLocale } from "@/lib/yo/types";

const Exercise = dynamic(() => import("../review/CourseDueReview").then(module => module.CourseReviewExercise));
const enabled = process.env.NEXT_PUBLIC_YO_SRS_SERVER_ENABLED === "true";
const button = "mt-3 min-h-11 rounded-xl border px-3 font-semibold";
type Review = { item: DueItem; exerciseId: string };
type Answer = { correct: boolean; assisted: boolean };

function AccountExercise({ owner, review, locale, close }: { owner: string; review: Review; locale: YoLocale; close: () => void }) {
  const firstAnswer = useRef<Answer | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "confirmed" | "pending" | "unavailable">("idle");
  const heading = useRef<HTMLHeadingElement>(null);
  const say = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  useEffect(() => {
    heading.current?.focus();
    return () => stopLessonAudio();
  }, []);

  async function save(answer: Answer) {
    setStatus("saving");
    setStatus(await submitAccountReview(owner, review.item, answer));
  }
  return <div className="mt-4 rounded-xl bg-emerald-50 p-4">
    <h4 ref={heading} tabIndex={-1} className="mb-3 font-semibold">{say("Révision d’italien", "Italian review", "Repaso de italiano")}</h4>
    <Exercise language="it" locale={locale} id={review.exerciseId} actions={{
      onAttempt(answer) {
        if (firstAnswer.current) return;
        firstAnswer.current = answer;
        void save(answer);
      },
      onContinue: () => { if (status === "confirmed" || status === "pending") close(); },
    }}/>
    {status === "saving" && <p role="status">{say("Enregistrement de ta première réponse…", "Saving your first answer…", "Guardando tu primera respuesta…")}</p>}
    {status === "pending" && <p role="status">{say("Ta première réponse attend la synchronisation.", "Your first answer is waiting to sync.", "Tu primera respuesta está pendiente de sincronización.")}</p>}
    {status === "unavailable" && <div role="status">
      <p>{say("Ta réponse n’a pas pu être enregistrée.", "Your answer could not be saved.", "No se pudo guardar tu respuesta.")}</p>
      <button type="button" className={button} onClick={() => firstAnswer.current && void save(firstAnswer.current)}>{say("Réessayer l’enregistrement", "Retry saving", "Volver a guardar")}</button>
    </div>}
    <button type="button" className={button} onClick={close}>{say("Fermer l’exercice", "Close exercise", "Cerrar el ejercicio")}</button>
  </div>;
}

export function AccountReviewPilot({ catalog, locale }: { catalog: CourseCatalog; locale: YoLocale }) {
  const { user, loading } = useAuth();
  if (!enabled || loading || !user || user.is_anonymous) return null;
  return <Account key={user.id} owner={user.id} catalog={catalog} locale={locale}/>;
}

function Account({ owner, catalog, locale }: { owner: string; catalog: CourseCatalog; locale: YoLocale }) {
  const [due, setDue] = useState<AccountDue | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(() => readSrsPending(owner));
  const [revision, setRevision] = useState(0);
  const [review, setReview] = useState<Review | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const say = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];

  useEffect(() => {
    const refresh = () => { setPending(readSrsPending(owner)); setRevision(value => value + 1); };
    const reconnect = () => { void flushSrsPending(owner).finally(refresh); };
    reconnect();
    window.addEventListener(SRS_OUTBOX_EVENT, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("online", reconnect);
    window.addEventListener("focus", reconnect);
    return () => {
      window.removeEventListener(SRS_OUTBOX_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("focus", reconnect);
    };
  }, [owner]);
  useEffect(() => {
    const controller = new AbortController();
    void fetchAccountDue(owner, controller.signal).then(value => {
      if (!controller.signal.aborted) { setDue(value); setLoading(false); }
    });
    return () => controller.abort();
  }, [owner, revision]);

  let next: Review | null = null;
  for (const item of due?.due ?? []) {
    if (pending.items.some(attempt => attempt.attemptId === item.revision)) continue;
    const exerciseId = findCourseReviewId(catalog, item.itemId);
    if (exerciseId) { next = { item, exerciseId }; break; }
  }
  function close() {
    setReview(null);
    setRevision(value => value + 1);
    title.current?.focus();
  }

  return <section className="my-4 rounded-2xl border border-emerald-200 bg-white p-4" data-yo-account-review-pilot>
    <h3 ref={title} tabIndex={-1} className="font-semibold">{say("Révisions du compte · pilote", "Account reviews · pilot", "Repasos de la cuenta · piloto")}</h3>
    <p className="mt-2 text-sm" role="status">{loading ? say("Chargement…", "Loading…", "Cargando…") : due
      ? say(String(due.totalDue) + " à revoir sur ton compte.", String(due.totalDue) + " due on your account.", String(due.totalDue) + " pendientes en tu cuenta.")
      : say("Révisions du compte indisponibles.", "Account reviews unavailable.", "Repasos de la cuenta no disponibles.")}</p>
    {review ? <AccountExercise key={review.item.revision} owner={owner} review={review} locale={locale} close={close}/>
      : next ? <button type="button" className={button} onClick={() => setReview(next)}>{say("Ouvrir le prochain exercice", "Open the next exercise", "Abrir el próximo ejercicio")}</button>
      : due && due.totalDue > 0 && !pending.items.length && <p role="status">{say("Le contenu de ces exercices est indisponible.", "The content for these exercises is unavailable.", "El contenido de estos ejercicios no está disponible.")}</p>}
    {pending.items.length > 0 && <p className="mt-2 text-sm" role="status">{say(String(pending.items.length) + " en attente de confirmation.", String(pending.items.length) + " awaiting confirmation.", String(pending.items.length) + " pendientes de confirmación.")}</p>}
    {!pending.persistent && <p className="mt-2 text-sm">{say("Certaines tentatives sont gardées pour cette session seulement.", "Some attempts are kept only in this session.", "Algunos intentos se guardan solo en esta sesión.")}</p>}
    <button type="button" className={button} onClick={() => { setLoading(true); void flushSrsPending(owner).finally(() => setRevision(v => v + 1)); }}>{say("Actualiser", "Refresh", "Actualizar")}</button>
  </section>;
}
