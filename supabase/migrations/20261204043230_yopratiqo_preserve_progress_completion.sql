BEGIN;

-- Upserts acquire a row lock before BEFORE UPDATE triggers execute. Keep
-- completion monotonic there, not in a race-prone application read/modify/write.
-- Existing rows are not rewritten and no authorization or privileges change.
CREATE OR REPLACE FUNCTION public.yopratiqo_progress_snapshots_preserve_completion()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO pg_catalog
AS $$
BEGIN
  IF OLD.progress_state = 'reviewed' THEN
    NEW.progress_state := 'reviewed';
  ELSIF OLD.progress_state = 'completed' AND NEW.progress_state = 'started' THEN
    NEW.progress_state := 'completed';
  END IF;
  -- Once known, preserve the first recorded completion timestamp.
  -- Do not invent historical timestamps for older reviewed rows.
  NEW.completed_at := COALESCE(OLD.completed_at, NEW.completed_at);
  NEW.last_activity_at := GREATEST(OLD.last_activity_at, NEW.last_activity_at);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.yopratiqo_progress_snapshots_preserve_completion() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_ypps_preserve_completion ON public.yopratiqo_progress_snapshots;
CREATE TRIGGER trg_ypps_preserve_completion
  BEFORE UPDATE ON public.yopratiqo_progress_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.yopratiqo_progress_snapshots_preserve_completion();

COMMIT;
