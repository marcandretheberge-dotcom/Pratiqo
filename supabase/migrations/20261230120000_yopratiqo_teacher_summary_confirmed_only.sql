-- A teacher reads a learner's YoPratiqo summary only for a CONFIRMED booking,
-- and never learns when the learner was last active.
--
-- NOT APPLIED. For review first. Publish the application code before this file:
-- the older code still writes the date, and its summaries would stay hidden.
BEGIN;

-- 1. The learner was never shown this date before sharing. Remove it from what is already stored.
UPDATE public.booking_yopratiqo_learning_summaries
  SET summary = summary - 'lastActivityDate'
  WHERE summary ? 'lastActivityDate';

-- 2. Same rule as before (20261201044408) with two changes: `confirmed` only, instead of
--    `pending_payment` too, and nothing that still carries the date.
DROP POLICY IF EXISTS byls_scoped_teacher_read ON public.booking_yopratiqo_learning_summaries;
CREATE POLICY byls_scoped_teacher_read ON public.booking_yopratiqo_learning_summaries
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR (
      consent_granted AND consent_granted_at IS NOT NULL
      AND shared_language IS NOT NULL AND summary_version = 'v2'
      AND summary->>'discipline' = shared_language
      AND NOT (summary ? 'lastActivityDate')
      AND EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_yopratiqo_learning_summaries.booking_id
          AND b.teacher_id = booking_yopratiqo_learning_summaries.teacher_id
          AND b.student_id = booking_yopratiqo_learning_summaries.student_id
          AND b.status = 'confirmed'
      )
    )
  );

COMMIT;
