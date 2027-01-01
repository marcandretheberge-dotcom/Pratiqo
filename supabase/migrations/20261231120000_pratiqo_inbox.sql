-- An account has one service inbox, independent of the booking and Café chats.
-- Only the server RPC is exposed. The sender never supplies a badge or a role.
CREATE SCHEMA pratiqo_mail;
REVOKE ALL ON SCHEMA pratiqo_mail FROM PUBLIC, anon, authenticated, service_role;

-- A direct thread has exactly one member. An announcement has no direct
-- recipient and a frozen audience. Author identity is kept for audit only.
CREATE TABLE pratiqo_mail.threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  audience integer,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 120),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  latest_team integer NOT NULL DEFAULT 1,
  latest_member integer NOT NULL DEFAULT 0,
  team_seen integer NOT NULL DEFAULT 0,
  CHECK ((recipient IS NOT NULL AND audience IS NULL)
      OR (recipient IS NULL AND audience IS NOT NULL AND audience > 0 AND booking IS NULL AND latest_member = 0))
);
CREATE INDEX pratiqo_threads_recent ON pratiqo_mail.threads(updated_at DESC, id DESC);
CREATE INDEX pratiqo_threads_recipient ON pratiqo_mail.threads(recipient);
CREATE INDEX pratiqo_threads_booking ON pratiqo_mail.threads(booking) WHERE booking IS NOT NULL;

-- The message number is local to its thread. A cursor cannot reveal other
-- conversations and a late read acknowledgement cannot hide a newer answer.
CREATE TABLE pratiqo_mail.posts (
  thread uuid NOT NULL REFERENCES pratiqo_mail.threads(id) ON DELETE CASCADE,
  n integer NOT NULL CHECK (n > 0),
  author uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  request_id uuid NOT NULL,
  from_team boolean NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 3000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (thread, n),
  UNIQUE (author, request_id)
);
CREATE TABLE pratiqo_mail.deliveries (
  member uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  thread uuid NOT NULL REFERENCES pratiqo_mail.threads(id) ON DELETE CASCADE,
  seen integer NOT NULL DEFAULT 0,
  PRIMARY KEY (member, thread)
);
CREATE INDEX pratiqo_delivery_thread ON pratiqo_mail.deliveries(thread);

ALTER TABLE pratiqo_mail.threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE pratiqo_mail.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE pratiqo_mail.deliveries ENABLE ROW LEVEL SECURITY;

CREATE VIEW pratiqo_mail.accounts AS
  SELECT p.id, p.role, p.name, coalesce(nullif(p.email,''), u.email) AS email
  FROM public.profiles p JOIN auth.users u ON u.id = p.id
  WHERE p.role IN ('student','teacher','admin')
    AND p.is_active IS TRUE AND p.deactivated_at IS NULL
    AND p.deleted_at IS NULL AND p.deletion_requested_at IS NULL AND p.anonymized_at IS NULL
    AND u.is_anonymous IS FALSE AND u.deleted_at IS NULL
    AND (u.banned_until IS NULL OR u.banned_until <= statement_timestamp());

-- Booking.teacher_id is the teacher row ID, not the teacher's account ID.
CREATE VIEW pratiqo_mail.lessons AS
  SELECT b.id, b.student_id, t.user_id AS teacher_user,
         coalesce(b.slot_date::text, nullif(b.date::text,'')) AS lesson_date,
         coalesce(nullif(b.time_slot::text,''), nullif(b.time::text,'')) AS lesson_time
  FROM public.bookings b LEFT JOIN public.teachers t ON t.id = b.teacher_id;

CREATE FUNCTION pratiqo_mail.target(p_recipient uuid, p_booking uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'recipient', jsonb_build_object('id', a.id, 'name', a.name, 'email', a.email),
    'participant', CASE WHEN l.id IS NULL THEN NULL WHEN l.student_id = a.id THEN 'student' ELSE 'teacher' END,
    'booking', l.id, 'lessonDate', l.lesson_date, 'lessonTime', l.lesson_time
  )
  FROM pratiqo_mail.accounts a
  LEFT JOIN pratiqo_mail.lessons l ON l.id = p_booking AND a.id IN (l.student_id, l.teacher_user)
  WHERE a.id = p_recipient AND a.role <> 'admin' AND (p_booking IS NULL OR l.id IS NOT NULL)
$$;

CREATE FUNCTION pratiqo_mail.visible(p_actor uuid, p_admin boolean)
RETURNS TABLE (id uuid, updated_at timestamptz, unread boolean)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT t.id, t.updated_at, t.latest_member > t.team_seen
  FROM pratiqo_mail.threads t WHERE p_admin
  UNION ALL
  SELECT t.id, t.updated_at, t.latest_team > d.seen
  FROM pratiqo_mail.deliveries d JOIN pratiqo_mail.threads t ON t.id = d.thread
  WHERE NOT p_admin AND d.member = p_actor
$$;

CREATE FUNCTION pratiqo_mail.summary(p_id uuid, p_admin boolean, p_unread boolean)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', t.id, 'announcement', t.recipient IS NULL, 'subject', t.subject,
    'preview', left(m.body, 160), 'updatedAt', t.updated_at, 'unread', p_unread,
    'booking', l.id, 'lessonDate', l.lesson_date, 'lessonTime', l.lesson_time
  ) || CASE
    WHEN NOT p_admin THEN '{}'::jsonb
    WHEN t.recipient IS NULL THEN jsonb_build_object('count', t.audience)
    ELSE jsonb_build_object('recipient', jsonb_build_object(
      'id', t.recipient, 'name', p.name, 'email', p.email))
  END
  FROM pratiqo_mail.threads t
  JOIN pratiqo_mail.posts m ON m.thread = t.id AND m.n = greatest(t.latest_team, t.latest_member)
  LEFT JOIN public.profiles p ON p.id = t.recipient
  LEFT JOIN pratiqo_mail.lessons l ON l.id = t.booking AND t.recipient IN (l.student_id, l.teacher_user)
  WHERE t.id = p_id
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA pratiqo_mail FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA pratiqo_mail FROM PUBLIC, anon, authenticated, service_role;

-- p_actor always comes from the authenticated server session. p_admin selects
-- which inbox is requested. It never grants privileges by itself.
CREATE FUNCTION public.pratiqo_inbox(p_actor uuid, p_admin boolean, p_action text, p_input jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor_role text;
  target_id uuid;
  booking_id uuid;
  thread_id uuid;
  request_key uuid;
  title text;
  content text;
  query_text text;
  page_offset integer;
  boundary integer;
  latest integer;
  expected integer;
  actual integer;
  unseen integer;
  item jsonb;
  page jsonb;
  t pratiqo_mail.threads%ROWTYPE;
  prior pratiqo_mail.posts%ROWTYPE;
  invalid CONSTANT jsonb := '{"error":"invalid"}';
  missing CONSTANT jsonb := '{"error":"not_found"}';
  forbidden CONSTANT jsonb := '{"error":"forbidden"}';
BEGIN
  SELECT a.role INTO actor_role FROM pratiqo_mail.accounts a WHERE a.id = p_actor;
  IF NOT FOUND OR p_admin IS NULL OR (p_admin AND actor_role <> 'admin') THEN RETURN forbidden; END IF;
  IF jsonb_typeof(p_input) IS DISTINCT FROM 'object' THEN RETURN invalid; END IF;
  IF NOT p_admin AND p_action IN ('send','announce','preview','recipient','search') THEN RETURN forbidden; END IF;
  IF NOT p_admin AND actor_role = 'admin' THEN
    IF p_action = 'unread' THEN RETURN '{"unread":0}'::jsonb; END IF;
    IF p_action = 'list' THEN RETURN '{"items":[],"more":false,"unread":0}'::jsonb; END IF;
    RETURN missing;
  END IF;

  IF p_action = 'preview' THEN
    RETURN jsonb_build_object('count', (SELECT count(*) FROM pratiqo_mail.accounts a WHERE a.role <> 'admin'));
  ELSIF p_action = 'search' THEN
    query_text := lower(btrim(p_input->>'q'));
    IF jsonb_typeof(p_input->'q') IS DISTINCT FROM 'string' OR char_length(query_text) NOT BETWEEN 1 AND 100 THEN RETURN invalid; END IF;
    SELECT coalesce(jsonb_agg(row_to_json(s)), '[]') INTO page
    FROM (
      SELECT a.id, a.name, a.email FROM pratiqo_mail.accounts a
      WHERE a.role <> 'admin' AND (
        strpos(lower(a.name), query_text) > 0 OR strpos(lower(a.email), query_text) > 0 OR a.id::text = query_text
      ) ORDER BY lower(a.name), lower(a.email), a.id LIMIT 20
    ) s;
    RETURN jsonb_build_object('items', page);
  ELSIF p_action IN ('list','unread') THEN
    SELECT count(*) INTO unseen FROM pratiqo_mail.visible(p_actor, p_admin) v WHERE v.unread;
    IF p_action = 'unread' THEN RETURN jsonb_build_object('unread', unseen); END IF;
    page_offset := coalesce((p_input->>'offset')::integer, 0);
    IF page_offset < 0 THEN RETURN invalid; END IF;
    SELECT coalesce(jsonb_agg(pratiqo_mail.summary(v.id, p_admin, v.unread)
             ORDER BY v.updated_at DESC, v.id DESC), '[]') INTO page
    FROM (
      SELECT * FROM pratiqo_mail.visible(p_actor, p_admin)
      ORDER BY updated_at DESC, id DESC LIMIT 31 OFFSET page_offset
    ) v;
    RETURN jsonb_build_object('items', page - 30, 'more', jsonb_array_length(page) > 30, 'unread', unseen);
  END IF;

  IF p_action IN ('detail','read','reply') THEN
    thread_id := (p_input->>'id')::uuid;
    IF thread_id IS NULL THEN RETURN invalid; END IF;
    SELECT * INTO t FROM pratiqo_mail.threads x WHERE x.id = thread_id AND (p_admin OR EXISTS (
      SELECT 1 FROM pratiqo_mail.deliveries d WHERE d.thread = x.id AND d.member = p_actor
    ));
    IF NOT FOUND THEN RETURN missing; END IF;
    latest := greatest(t.latest_team, t.latest_member);
    IF p_action = 'detail' THEN
      boundary := (p_input->>'before')::integer;
      IF boundary <= 0 THEN RETURN invalid; END IF;
      SELECT pratiqo_mail.summary(v.id, p_admin, v.unread) INTO item
        FROM pratiqo_mail.visible(p_actor, p_admin) v WHERE v.id = thread_id;
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', m.n, 'fromTeam', m.from_team, 'body', m.body, 'createdAt', m.created_at
      ) ORDER BY m.n), '[]') INTO page
      FROM (
        SELECT n, from_team, body, created_at FROM pratiqo_mail.posts
        WHERE thread = thread_id AND (boundary IS NULL OR n < boundary)
        ORDER BY n DESC LIMIT 51
      ) m;
      RETURN jsonb_build_object('item', item, 'messages', CASE WHEN jsonb_array_length(page) > 50 THEN page - 0 ELSE page END,
                                'more', jsonb_array_length(page) > 50);
    ELSIF p_action = 'read' THEN
      boundary := (p_input->>'through')::integer;
      IF boundary IS NULL OR boundary NOT BETWEEN 1 AND latest THEN RETURN invalid; END IF;
      IF p_admin THEN
        UPDATE pratiqo_mail.threads SET team_seen = boundary WHERE id = thread_id AND team_seen < boundary;
      ELSE
        UPDATE pratiqo_mail.deliveries SET seen = boundary WHERE member = p_actor AND thread = thread_id AND seen < boundary;
      END IF;
      RETURN '{"ok":true}'::jsonb;
    END IF;
    IF t.recipient IS NULL THEN RETURN forbidden; END IF;
    target_id := t.recipient;
    booking_id := t.booking;
  ELSIF p_action IN ('send','recipient') THEN
    target_id := (p_input->>'recipient')::uuid;
    booking_id := (p_input->>'booking')::uuid;
    IF target_id IS NULL THEN RETURN invalid; END IF;
  ELSIF p_action <> 'announce' OR p_action IS NULL THEN
    RETURN invalid;
  END IF;

  IF p_action <> 'announce' THEN
    item := pratiqo_mail.target(target_id, booking_id);
    IF item IS NULL THEN RETURN missing; END IF;
    IF p_action = 'recipient' THEN RETURN item; END IF;
  END IF;
  request_key := (p_input->>'requestId')::uuid;
  content := btrim(p_input->>'body', E' \n\t\r');
  IF request_key IS NULL OR jsonb_typeof(p_input->'body') IS DISTINCT FROM 'string'
     OR char_length(content) NOT BETWEEN 1 AND 3000 THEN RETURN invalid; END IF;
  IF p_action <> 'reply' THEN
    title := btrim(p_input->>'subject', E' \n\t\r');
    IF jsonb_typeof(p_input->'subject') IS DISTINCT FROM 'string' OR char_length(title) NOT BETWEEN 1 AND 120
       OR title ~ E'[\n\r]' THEN RETURN invalid; END IF;
  END IF;
  IF p_action = 'announce' THEN
    expected := (p_input->>'count')::integer;
    IF expected IS NULL OR expected < 1 OR p_input ?| ARRAY['booking','recipient','id'] THEN RETURN invalid; END IF;
  END IF;

  -- Serialize retries by the same sender, including across different actions.
  PERFORM pg_advisory_xact_lock(hashtextextended('pratiqo-mail:' || p_actor::text, 0));
  SELECT * INTO prior FROM pratiqo_mail.posts m WHERE m.author = p_actor AND m.request_id = request_key;
  IF FOUND THEN
    SELECT * INTO t FROM pratiqo_mail.threads x WHERE x.id = prior.thread;
    IF prior.body = content AND prior.from_team = p_admin AND (
      (p_action = 'reply' AND prior.n > 1 AND prior.thread = thread_id)
      OR (p_action = 'send' AND prior.n = 1 AND t.recipient = target_id AND t.subject = title AND t.booking IS NOT DISTINCT FROM booking_id)
      OR (p_action = 'announce' AND t.audience = expected AND t.subject = title)
    ) THEN RETURN jsonb_build_object('id', prior.thread); END IF;
    RETURN '{"error":"conflict"}'::jsonb;
  END IF;

  IF p_action = 'reply' THEN
    -- Allocate the next sequence number while holding the row lock, even
    -- when two different admins or the customer answer at the same time.
    UPDATE pratiqo_mail.threads SET
      latest_team = CASE WHEN p_admin THEN greatest(latest_team, latest_member) + 1 ELSE latest_team END,
      latest_member = CASE WHEN NOT p_admin THEN greatest(latest_team, latest_member) + 1 ELSE latest_member END,
      updated_at = clock_timestamp()
    WHERE id = thread_id RETURNING greatest(latest_team, latest_member) INTO latest;
    IF NOT FOUND THEN RETURN missing; END IF;
  ELSE
    INSERT INTO pratiqo_mail.threads (recipient, booking, audience, subject)
    VALUES (target_id, booking_id, expected, title) RETURNING id INTO thread_id;
    latest := 1;
    IF p_action = 'send' THEN
      INSERT INTO pratiqo_mail.deliveries(member, thread) VALUES (target_id, thread_id);
    ELSE
      -- Freeze the precise audience inserted by this statement. Roll back
      -- the entire announcement if the confirmed headcount changed.
      INSERT INTO pratiqo_mail.deliveries(member, thread)
      SELECT a.id, thread_id FROM pratiqo_mail.accounts a WHERE a.role <> 'admin';
      GET DIAGNOSTICS actual = ROW_COUNT;
      IF actual <> expected THEN RAISE SQLSTATE 'P9101'; END IF;
    END IF;
  END IF;
  INSERT INTO pratiqo_mail.posts(thread, n, author, request_id, from_team, body)
  VALUES (thread_id, latest, p_actor, request_key, p_admin, content);
  RETURN jsonb_build_object('id', thread_id);
EXCEPTION
  WHEN SQLSTATE 'P9101' THEN RETURN '{"error":"audience_changed"}'::jsonb;
  WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN invalid;
  WHEN foreign_key_violation THEN RETURN missing;
END
$$;

REVOKE ALL ON FUNCTION public.pratiqo_inbox(uuid, boolean, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pratiqo_inbox(uuid, boolean, text, jsonb) TO service_role;
