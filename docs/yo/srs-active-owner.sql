BEGIN;

CREATE SCHEMA IF NOT EXISTS yo_srs_private;
REVOKE ALL ON SCHEMA yo_srs_private FROM PUBLIC, anon, authenticated, service_role;

-- The service can receive an offline attempt after a learner requests deletion.
-- Lock the profile and auth rows through commit so a concurrent deactivation
-- and a learning write have a definite order.
CREATE OR REPLACE FUNCTION yo_srs_private.require_active_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'yo_learning_owner_changed' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM auth.users AS u
    JOIN public.profiles AS p ON p.id = u.id
    WHERE u.id = NEW.user_id AND NOT coalesce(u.is_anonymous, false)
      AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until <= now())
      AND p.is_active AND p.deactivated_at IS NULL AND p.deleted_at IS NULL
      AND p.anonymized_at IS NULL AND p.deletion_requested_at IS NULL
    FOR SHARE OF u, p;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'yo_learning_owner_inactive' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION yo_srs_private.require_active_owner() FROM PUBLIC, anon, authenticated, service_role;

DO $$
DECLARE target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'yo_srs_items', 'yo_srs_import_state', 'yo_learning_events',
    'yo_daily_preferences', 'yo_daily_completions', 'yo_daily_artifacts'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS yo_active_review_owner ON public.%I', target);
    EXECUTE format('CREATE TRIGGER yo_active_review_owner BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION yo_srs_private.require_active_owner()', target);
  END LOOP;
END;
$$;

COMMIT;
