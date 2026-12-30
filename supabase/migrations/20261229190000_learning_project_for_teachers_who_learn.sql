-- PROPOSED, NOT APPLIED. A learner who starts teaching keeps their learning project.
-- Additive: no table, row or existing policy changes. The site works the same
-- before it is applied (the project stays hidden for people who teach) and after.
-- Undo: supabase/rollbacks/20261229190000_learning_project_for_teachers_who_learn.sql
-- Only the terms in force count, as in lib/auth/studentOnboardingConsent.ts. When that version
-- changes, replace this function in the same release; a test compares the two.
CREATE FUNCTION public.teaches_and_learns() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid())
    AND p.role = 'teacher' AND p.companion_chosen IS TRUE
    AND p.student_onboarding_consent_completed_at IS NOT NULL
    AND p.student_onboarding_consent_version = 'student_onboarding_consent_v1_2026_06');
$$;
REVOKE ALL ON FUNCTION public.teaches_and_learns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teaches_and_learns() TO authenticated;

CREATE POLICY student_learning_project_teaching_owner ON public.student_learning_projects
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.teaches_and_learns()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.teaches_and_learns()));
