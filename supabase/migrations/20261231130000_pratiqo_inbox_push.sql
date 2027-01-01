-- Private device registrations for empty Web Push wake-ups. The application
-- validates provider origins on registration and again before contacting them.
-- Endpoints are sensitive. Only the server's delivery worker may retrieve them.
CREATE TABLE pratiqo_mail.push_devices (
  endpoint text PRIMARY KEY CHECK (
    octet_length(endpoint) <= 2048 AND endpoint ~ '^https://[^/[:space:]]+/[^[:space:]]+$'
  ),
  member uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  version uuid NOT NULL DEFAULT gen_random_uuid(),
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX pratiqo_push_devices_member ON pratiqo_mail.push_devices(member, registered_at DESC);
ALTER TABLE pratiqo_mail.push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pratiqo_mail.push_devices FROM PUBLIC, anon, authenticated, service_role;

-- Claiming a post is atomic with respect to other workers. This timestamp
-- records an attempt, never a guarantee that the device showed an alert.
ALTER TABLE pratiqo_mail.posts ADD COLUMN push_claimed_at timestamptz;

-- Provider rejection cleanup also runs for system messages without an admin.
-- Match both values so a delayed response cannot remove a fresh registration.
CREATE FUNCTION public.pratiqo_inbox_expire_device(p_endpoint text, p_version uuid)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM pratiqo_mail.push_devices s WHERE s.endpoint = p_endpoint AND s.version = p_version
$$;
REVOKE ALL ON FUNCTION public.pratiqo_inbox_expire_device(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pratiqo_inbox_expire_device(text, uuid) TO service_role;

-- Like pratiqo_inbox, this is callable only by the server after user verification.
-- The server supplies p_actor. No browser can supply its own account or read
-- another account's endpoints, even through the status action.
CREATE FUNCTION public.pratiqo_inbox_push(p_actor uuid, p_action text, p_input jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor_role text;
  target_endpoint text;
  items jsonb;
  invalid CONSTANT jsonb := '{"error":"invalid"}';
  forbidden CONSTANT jsonb := '{"error":"forbidden"}';
BEGIN
  SELECT a.role INTO actor_role FROM pratiqo_mail.accounts a WHERE a.id = p_actor;
  IF NOT FOUND THEN RETURN forbidden; END IF;
  IF jsonb_typeof(p_input) IS DISTINCT FROM 'object' THEN RETURN invalid; END IF;

  IF p_action IN ('claim', 'expire') THEN
    IF actor_role <> 'admin' THEN RETURN forbidden; END IF;
  ELSIF p_action IN ('status', 'subscribe', 'unsubscribe') THEN
    IF actor_role NOT IN ('student', 'teacher') THEN RETURN forbidden; END IF;
  ELSE
    RETURN invalid;
  END IF;

  IF p_action = 'claim' THEN
    IF jsonb_typeof(p_input->'requestId') IS DISTINCT FROM 'string'
       OR jsonb_typeof(p_input->'id') IS DISTINCT FROM 'string' THEN RETURN invalid; END IF;

    -- Consume even an empty claim. A retry after reading, switching accounts
    -- or registering a new browser must never trigger a retrospective alert.
    WITH claimed AS (
      UPDATE pratiqo_mail.posts m SET push_claimed_at = clock_timestamp()
      FROM pratiqo_mail.threads t
      WHERE m.thread = (p_input->>'id')::uuid AND t.id = m.thread
        AND t.recipient IS NOT NULL AND m.from_team AND m.author = p_actor
        AND m.request_id = (p_input->>'requestId')::uuid AND m.push_claimed_at IS NULL
      RETURNING m.thread, m.n, m.created_at, t.recipient
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'version', s.version)), '[]')
      INTO items
    FROM claimed c
    JOIN pratiqo_mail.deliveries d ON d.thread = c.thread AND d.member = c.recipient AND d.seen < c.n
    JOIN pratiqo_mail.accounts a ON a.id = d.member AND a.role IN ('student', 'teacher')
    JOIN pratiqo_mail.push_devices s ON s.member = a.id AND s.registered_at <= c.created_at;
    RETURN jsonb_build_object('items', items);
  END IF;

  target_endpoint := p_input->>'endpoint';
  IF jsonb_typeof(p_input->'endpoint') IS DISTINCT FROM 'string'
     OR octet_length(target_endpoint) > 2048
     OR target_endpoint !~ '^https://[^/[:space:]]+/[^[:space:]]+$' THEN RETURN invalid; END IF;

  IF p_action = 'expire' THEN
    -- A delayed provider rejection must not remove a fresh registration.
    IF jsonb_typeof(p_input->'version') IS DISTINCT FROM 'string' THEN RETURN invalid; END IF;
    PERFORM public.pratiqo_inbox_expire_device(target_endpoint, (p_input->>'version')::uuid);
    RETURN '{"ok":true}'::jsonb;
  ELSIF p_action = 'subscribe' THEN
    -- Serialize per-member enrollment across devices. Only explicit opt-in
    -- transfers an endpoint after an account switch in a shared browser.
    PERFORM pg_advisory_xact_lock(hashtextextended('pratiqo-push:' || p_actor::text, 0));
    INSERT INTO pratiqo_mail.push_devices (endpoint, member) VALUES (target_endpoint, p_actor)
      ON CONFLICT (endpoint) DO UPDATE SET member = excluded.member,
        registered_at = excluded.registered_at, version = excluded.version;
    DELETE FROM pratiqo_mail.push_devices s WHERE s.member = p_actor AND s.endpoint IN (
      SELECT b.endpoint FROM pratiqo_mail.push_devices b WHERE b.member = p_actor
      ORDER BY (b.endpoint = target_endpoint) DESC, b.registered_at DESC, b.endpoint OFFSET 8
    );
  ELSIF p_action = 'unsubscribe' THEN
    DELETE FROM pratiqo_mail.push_devices s WHERE s.member = p_actor AND s.endpoint = target_endpoint;
  END IF;
  RETURN jsonb_build_object('subscribed', EXISTS (
    SELECT 1 FROM pratiqo_mail.push_devices s WHERE s.member = p_actor AND s.endpoint = target_endpoint
  ));
EXCEPTION
  WHEN invalid_text_representation THEN RETURN invalid;
  WHEN foreign_key_violation THEN RETURN forbidden;
END
$$;

REVOKE ALL ON FUNCTION public.pratiqo_inbox_push(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pratiqo_inbox_push(uuid, text, jsonb) TO service_role;

-- Ordinary private conversations may still share the same booking. A unique
-- system notice serializes concurrent delivery attempts, without a trigger.
ALTER TABLE pratiqo_mail.threads ADD COLUMN cancellation_notice boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX pratiqo_cancellation_once ON pratiqo_mail.threads (booking) WHERE cancellation_notice;

CREATE FUNCTION public.pratiqo_inbox_cancelled(
  p_actor uuid, p_booking uuid, p_cancelled_at timestamptz, p_recipient uuid, p_subject text, p_body text
)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  thread_id uuid;
  devices jsonb;
  skipped CONSTANT jsonb := '{"items":[]}';
BEGIN
  IF p_subject IS NULL OR char_length(btrim(p_subject)) NOT BETWEEN 1 AND 120
     OR p_subject ~ E'[\n\r]' OR p_body IS NULL OR char_length(btrim(p_body)) NOT BETWEEN 1 AND 3000
     OR p_recipient = p_actor THEN RETURN skipped; END IF;

  -- Re-read the committed event. The cancelling party's role is the one on
  -- this booking, not necessarily the primary role on their user profile.
  SELECT jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'version', d.version)) INTO devices
  FROM public.bookings b
  JOIN public.teachers t ON t.id = b.teacher_id
  JOIN pratiqo_mail.accounts a ON a.id = p_recipient AND a.role IN ('student', 'teacher')
  JOIN pratiqo_mail.push_devices d ON d.member = a.id AND d.registered_at < b.cancelled_at
  WHERE b.id = p_booking AND b.status = 'cancelled' AND b.cancelled_at = p_cancelled_at
    AND b.cancelled_by = p_actor
    AND ((b.cancelled_by_role = 'student' AND b.student_id = p_actor AND t.user_id = p_recipient)
      OR (b.cancelled_by_role = 'teacher' AND t.user_id = p_actor AND b.student_id = p_recipient));
  IF devices IS NULL THEN RETURN skipped; END IF;

  INSERT INTO pratiqo_mail.threads (booking, recipient, subject, cancellation_notice)
  VALUES (p_booking, p_recipient, btrim(p_subject), true)
  ON CONFLICT (booking) WHERE cancellation_notice DO NOTHING
  RETURNING id INTO thread_id;
  IF NOT FOUND THEN RETURN skipped; END IF;
  INSERT INTO pratiqo_mail.deliveries (member, thread) VALUES (p_recipient, thread_id);
  INSERT INTO pratiqo_mail.posts (thread, n, author, request_id, from_team, body, push_claimed_at)
  VALUES (thread_id, 1, NULL, gen_random_uuid(), true, btrim(p_body), clock_timestamp());
  RETURN jsonb_build_object('items', devices);
EXCEPTION
  WHEN foreign_key_violation THEN RETURN skipped;
END
$$;
REVOKE ALL ON FUNCTION public.pratiqo_inbox_cancelled(uuid, uuid, timestamptz, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pratiqo_inbox_cancelled(uuid, uuid, timestamptz, uuid, text, text)
  TO service_role;
