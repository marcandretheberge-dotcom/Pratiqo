-- ON CONFLICT DO UPDATE holds the row lock before this trigger runs, including
-- when two devices save the same module concurrently. Existing rows stay intact.
CREATE OR REPLACE FUNCTION public.yopratiqo_preserve_module_completion()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.progress_state = 'completed' THEN
    NEW.progress_state := 'completed';
    NEW.completed_at := COALESCE(OLD.completed_at, NEW.completed_at);
  ELSIF OLD.progress_state = 'reviewed' AND NEW.progress_state = 'started' THEN
    NEW.progress_state := 'reviewed';
  END IF;
  NEW.last_activity_at := GREATEST(OLD.last_activity_at, NEW.last_activity_at);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.yopratiqo_preserve_module_completion() FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE TRIGGER trg_ypps_preserve_completion
  BEFORE UPDATE ON public.yopratiqo_progress_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.yopratiqo_preserve_module_completion();
