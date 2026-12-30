-- Undoes supabase/migrations/20261229190000_learning_project_for_teachers_who_learn.sql.
-- Kept outside migrations/ so that no tool ever runs it by itself.
-- Removes one rule and one function. No table, row or other rule is touched:
-- projects saved meanwhile stay in the table, hidden again for people who teach.
BEGIN;
DROP POLICY IF EXISTS student_learning_project_teaching_owner ON public.student_learning_projects;
DROP FUNCTION IF EXISTS public.teaches_and_learns();
COMMIT;
