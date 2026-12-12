-- =============================================================================
-- 20261207120000_yopratiqo_tutor_review_handoffs.sql
--
-- Roadmap item 12 · Close the tutor feedback loop.
--
-- After a completed lesson the booked tutor may tag the objectives that were
-- practiced. Each tag becomes one entry in the learner's YoPratiqo review queue
-- for the booked language, due one standard review interval after the lesson.
--
-- Why a dedicated table
-- ---------------------
--   • public.yo_srs_items is item-level Leitner state for the gated Italian
--     server pilot, with XP side effects through yo_learning_events. A tutor
--     tag is neither an attempt nor XP, and covers every booked language.
--   • docs/yo/scheduler-v2-storage-candidate.sql is an isolated candidate,
--     not a production schema.
--
-- Privacy and access
-- ------------------
--   • A row holds identifiers, an authored objective title and two dates.
--     No score, level, strength, difficulty or free-form note.
--   • The learner reads their own rows. Nobody writes from a client: the
--     tutor's route validates the tutor, the completed booking and the
--     booked course catalog, then writes with the service role.
--   • The insert trigger re-checks the booking (completed, same learner, same
--     teacher) so a service-role bug cannot attach a tag to a cancelled or
--     unrelated booking.
--   • Rows follow the learner's account and the booking (ON DELETE CASCADE).
--
-- Not applied to production by this change.
-- =============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.yopratiqo_tutor_review_handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  teacher_id text NOT NULL,
  language text NOT NULL CHECK (language IN ('it','en','fr','es','de','pt','ja','zh')),
  course_id text NOT NULL CHECK (course_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$'),
  module_id text NOT NULL CHECK (module_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$'),
  objective_title text NOT NULL CHECK (char_length(objective_title) BETWEEN 1 AND 160),
  lesson_ended_at timestamptz NOT NULL,
  review_due_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT yopratiqo_tutor_review_handoffs_once UNIQUE (booking_id, course_id, module_id),
  CONSTRAINT yopratiqo_tutor_review_handoffs_due_after_lesson
    CHECK (review_due_at > lesson_ended_at AND review_due_at <= lesson_ended_at + interval '15 days')
);

COMMENT ON TABLE public.yopratiqo_tutor_review_handoffs IS
  'Roadmap item 12: objectives a booked tutor tagged after a completed lesson, queued for the learner''s next review in the booked language. Learner reads own; service-role writes only. No scores, levels or notes.';

CREATE INDEX IF NOT EXISTS yopratiqo_tutor_review_handoffs_queue_idx
  ON public.yopratiqo_tutor_review_handoffs (student_id, language, review_due_at);

-- Defense in depth for the route's checks. Invoker rights; built-in names are
-- schema-qualified and the search path is fixed.
CREATE OR REPLACE FUNCTION public.yopratiqo_tutor_review_handoffs_check_booking()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO pg_catalog
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = NEW.booking_id
      AND b.student_id = NEW.student_id
      AND b.teacher_id = NEW.teacher_id
      AND b.status = 'completed'
  ) THEN
    RAISE EXCEPTION 'Tutor review handoff requires a completed booking with the same learner and teacher'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS yopratiqo_tutor_review_handoffs_check_booking ON public.yopratiqo_tutor_review_handoffs;
CREATE TRIGGER yopratiqo_tutor_review_handoffs_check_booking
  BEFORE INSERT OR UPDATE ON public.yopratiqo_tutor_review_handoffs
  FOR EACH ROW EXECUTE FUNCTION public.yopratiqo_tutor_review_handoffs_check_booking();

ALTER TABLE public.yopratiqo_tutor_review_handoffs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.yopratiqo_tutor_review_handoffs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.yopratiqo_tutor_review_handoffs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.yopratiqo_tutor_review_handoffs TO service_role;
REVOKE ALL ON FUNCTION public.yopratiqo_tutor_review_handoffs_check_booking() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS ytrh_learner_read_own ON public.yopratiqo_tutor_review_handoffs;
CREATE POLICY ytrh_learner_read_own ON public.yopratiqo_tutor_review_handoffs
  FOR SELECT TO authenticated
  USING (student_id = (SELECT auth.uid()));

COMMIT;
