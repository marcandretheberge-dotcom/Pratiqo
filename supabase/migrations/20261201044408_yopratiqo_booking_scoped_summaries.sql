BEGIN;

-- Only the server sets a booking language after checking the learner's consent.
-- Historical rows remain available to their owners for a fresh sharing decision.
ALTER TABLE public.booking_yopratiqo_learning_summaries
  ADD COLUMN IF NOT EXISTS shared_language text
    CHECK (shared_language IN ('it','en','fr','es','de','pt','ja','zh'));

-- Both timestamp triggers use only the built-in clock.
ALTER FUNCTION public.booking_yopratiqo_learning_summaries_set_updated_at() SET search_path TO pg_catalog;
ALTER FUNCTION public.yopratiqo_progress_snapshots_set_updated_at() SET search_path TO pg_catalog;

DROP POLICY IF EXISTS byls_scoped_teacher_read ON public.booking_yopratiqo_learning_summaries;
CREATE POLICY byls_scoped_teacher_read ON public.booking_yopratiqo_learning_summaries
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR (
      consent_granted AND consent_granted_at IS NOT NULL
      AND shared_language IS NOT NULL AND summary_version = 'v2'
      AND summary->>'discipline' = shared_language
      AND EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_yopratiqo_learning_summaries.booking_id
          AND b.teacher_id = booking_yopratiqo_learning_summaries.teacher_id
          AND b.student_id = booking_yopratiqo_learning_summaries.student_id
          AND b.status IN ('pending_payment','confirmed')
      )
    )
  );

COMMIT;
