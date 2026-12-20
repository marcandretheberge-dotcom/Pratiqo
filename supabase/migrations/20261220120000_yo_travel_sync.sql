-- =============================================================================
-- 20261220120000_yo_travel_sync.sql
--
-- YoPratiqo travel points and trips on the server, so a learner finds the
-- same balance and the same journey on the website and in the app
-- (docs/yo/CHECKOUT_MONDIAL_PLAN.md, phase 1; roadmap item 11).
--
-- Rules (decided by Marc-André, 12–19 December 2026; mirrors
-- lib/yo/trips/travelPoints.ts, and tests/yo/yopratiqoTravelSyncDatabase.test.ts
-- checks both agree):
--   • 2 000 welcome points, once per account (movement id 'start').
--   • +200 once per calendar month after the welcome month, months missed
--     caught up later, each month credited once (movement id 'grant:YYYY-MM').
--   • The plane to a country costs 1 500 and includes its first stop
--     ('<destination>:plane'); every other new stop costs 200
--     ('<destination>:hop:<stop>'). Revisits are free.
--   • A departure needs the stops in order and the previous stop stamped.
--
-- Tables
--   • public.yo_travel_movements — append-only points ledger. The balance is
--     the sum of the rows. (user_id, movement_id) is unique, so a double tap,
--     a second device or a replayed request never debits or credits twice.
--     'purchase' and 'refund' rows are reserved for the verified payment
--     webhooks of phase 2: no function here writes them.
--   • public.yo_travel_trips — per learner and destination: stops reached
--     (in travel order) and stops stamped.
--
-- Access: RLS on, nothing granted to anon or authenticated. Only the service
-- role (the authenticated /api/yo/travel route) reads or writes, through the
-- three functions below. No SECURITY DEFINER. Rows go with the account
-- (ON DELETE CASCADE). This migration sells nothing and changes no payment
-- table: paid checkout stays closed (YOPRATIQO_PAID_CHECKOUT_ENABLED=false).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.yo_travel_movements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  movement_id text NOT NULL CHECK (movement_id ~ '^[a-z0-9][a-z0-9:._-]{0,119}$'),
  kind text NOT NULL CHECK (kind IN ('start', 'grant', 'purchase', 'plane', 'hop', 'refund', 'adjustment')),
  amount integer NOT NULL CHECK (amount <> 0 AND amount BETWEEN -100000 AND 100000),
  destination_id text CHECK (destination_id IS NULL OR destination_id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  stop_id text CHECK (stop_id IS NULL OR stop_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT yo_travel_movements_sign CHECK (
    (kind IN ('start', 'grant', 'purchase') AND amount > 0)
    OR (kind IN ('plane', 'hop', 'refund') AND amount < 0)
    OR kind = 'adjustment'),
  CONSTRAINT yo_travel_movements_user_movement_uniq UNIQUE (user_id, movement_id)
);

COMMENT ON TABLE public.yo_travel_movements IS
  'Append-only YoPratiqo travel points ledger: balance = sum(amount). Service-only. Never updated or deleted except by account deletion (cascade).';

CREATE TABLE IF NOT EXISTS public.yo_travel_trips (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  destination_id text NOT NULL CHECK (destination_id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  reached text[] NOT NULL DEFAULT '{}' CHECK (cardinality(reached) <= 200),
  stamped text[] NOT NULL DEFAULT '{}' CHECK (cardinality(stamped) <= 200),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, destination_id),
  CONSTRAINT yo_travel_trips_stamped_reached CHECK (stamped <@ reached)
);

COMMENT ON TABLE public.yo_travel_trips IS
  'YoPratiqo trip per learner and destination: stops reached in travel order, stops stamped. Service-only.';

ALTER TABLE public.yo_travel_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yo_travel_trips ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.yo_travel_movements, public.yo_travel_trips FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.yo_travel_movements TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.yo_travel_trips TO service_role;

-- ─────────────────────────────────────────────────────────────────────────
-- State returned by every function: balance, ledger and one destination's trip.
CREATE OR REPLACE FUNCTION public.yo_travel_state(p_user_id uuid, p_destination text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT pg_catalog.jsonb_build_object(
    'balance', COALESCE((SELECT sum(m.amount) FROM public.yo_travel_movements m WHERE m.user_id = p_user_id), 0),
    'movements', COALESCE((SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', m.movement_id, 'kind', m.kind, 'amount', m.amount,
        'at', (extract(epoch FROM m.occurred_at) * 1000)::bigint) ORDER BY m.id)
      FROM public.yo_travel_movements m WHERE m.user_id = p_user_id), '[]'::jsonb),
    'trip', COALESCE((SELECT pg_catalog.jsonb_build_object('reached', pg_catalog.to_jsonb(t.reached), 'stamped', pg_catalog.to_jsonb(t.stamped))
      FROM public.yo_travel_trips t WHERE t.user_id = p_user_id AND t.destination_id = p_destination),
      '{"reached": [], "stamped": []}'::jsonb));
$$;

-- Open the wallet: the welcome points once per account, then every monthly
-- grant due up to p_now (bounded to 120 months so a wrong clock cannot flood it).
CREATE OR REPLACE FUNCTION public.yo_travel_open(p_user_id uuid, p_destination text, p_now timestamptz DEFAULT now())
RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  started timestamptz;
  month_start timestamp;
BEGIN
  IF p_user_id IS NULL OR p_destination IS NULL OR p_now IS NULL THEN RAISE EXCEPTION 'invalid_request'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 20261220));
  INSERT INTO public.yo_travel_movements(user_id, movement_id, kind, amount, occurred_at)
    VALUES (p_user_id, 'start', 'start', 2000, p_now)
    ON CONFLICT (user_id, movement_id) DO NOTHING;
  SELECT occurred_at INTO started FROM public.yo_travel_movements WHERE user_id = p_user_id AND movement_id = 'start';
  FOR i IN 1..120 LOOP
    month_start := pg_catalog.date_trunc('month', started AT TIME ZONE 'UTC') + pg_catalog.make_interval(months => i);
    EXIT WHEN month_start > p_now AT TIME ZONE 'UTC';
    INSERT INTO public.yo_travel_movements(user_id, movement_id, kind, amount, occurred_at)
      VALUES (p_user_id, 'grant:' || pg_catalog.to_char(month_start, 'YYYY-MM'), 'grant', 200, month_start AT TIME ZONE 'UTC')
      ON CONFLICT (user_id, movement_id) DO NOTHING;
  END LOOP;
  RETURN pg_catalog.jsonb_build_object('result', 'ok') || public.yo_travel_state(p_user_id, p_destination);
END;
$$;

-- Leave for a stop. p_stops is the destination's ordered stop list, supplied
-- by the server from its own catalogue (never by the browser).
-- Results: ok (debited) · resumed (already paid, arrival recorded now, 0 point)
-- · already (stop reached, nothing to do) · unknown_stop · order · unstamped
-- · insufficient · no_wallet.
CREATE OR REPLACE FUNCTION public.yo_travel_depart(p_user_id uuid, p_destination text, p_stops text[], p_stop text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  trip_reached text[];
  trip_stamped text[];
  stop_index integer;
  move_id text;
  move_kind text;
  cost integer;
  outcome text;
BEGIN
  IF p_user_id IS NULL OR p_destination IS NULL OR p_stops IS NULL OR p_stop IS NULL
     OR cardinality(p_stops) = 0 OR cardinality(p_stops) > 200 THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 20261220));
  IF NOT EXISTS (SELECT 1 FROM public.yo_travel_movements WHERE user_id = p_user_id AND movement_id = 'start') THEN
    RETURN pg_catalog.jsonb_build_object('result', 'no_wallet') || public.yo_travel_state(p_user_id, p_destination);
  END IF;
  SELECT reached, stamped INTO trip_reached, trip_stamped
    FROM public.yo_travel_trips WHERE user_id = p_user_id AND destination_id = p_destination FOR UPDATE;
  trip_reached := COALESCE(trip_reached, '{}');
  trip_stamped := COALESCE(trip_stamped, '{}');
  stop_index := pg_catalog.array_position(p_stops, p_stop);

  IF p_stop = ANY(trip_reached) THEN outcome := 'already';
  ELSIF stop_index IS NULL THEN outcome := 'unknown_stop';
  ELSIF stop_index - 1 <> cardinality(trip_reached) THEN outcome := 'order';
  ELSIF stop_index > 1 AND NOT (p_stops[stop_index - 1] = ANY(trip_stamped)) THEN outcome := 'unstamped';
  ELSE
    move_kind := CASE WHEN stop_index = 1 THEN 'plane' ELSE 'hop' END;
    move_id := p_destination || CASE WHEN stop_index = 1 THEN ':plane' ELSE ':hop:' || p_stop END;
    cost := CASE WHEN stop_index = 1 THEN 1500 ELSE 200 END;
    IF EXISTS (SELECT 1 FROM public.yo_travel_movements WHERE user_id = p_user_id AND movement_id = move_id) THEN
      outcome := 'resumed';
    ELSIF (SELECT sum(amount) FROM public.yo_travel_movements WHERE user_id = p_user_id) < cost THEN
      outcome := 'insufficient';
    ELSE
      INSERT INTO public.yo_travel_movements(user_id, movement_id, kind, amount, destination_id, stop_id)
        VALUES (p_user_id, move_id, move_kind, -cost, p_destination, p_stop);
      outcome := 'ok';
    END IF;
    IF outcome IN ('ok', 'resumed') THEN
      INSERT INTO public.yo_travel_trips(user_id, destination_id, reached)
        VALUES (p_user_id, p_destination, ARRAY[p_stop])
        ON CONFLICT (user_id, destination_id) DO UPDATE
          SET reached = public.yo_travel_trips.reached || p_stop, updated_at = now();
    END IF;
  END IF;
  RETURN pg_catalog.jsonb_build_object('result', outcome) || public.yo_travel_state(p_user_id, p_destination);
END;
$$;

-- Stamp a reached stop once its core game is passed. Idempotent.
-- Results: ok · already · not_reached.
CREATE OR REPLACE FUNCTION public.yo_travel_stamp(p_user_id uuid, p_destination text, p_stop text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  trip_reached text[];
  trip_stamped text[];
  outcome text;
BEGIN
  IF p_user_id IS NULL OR p_destination IS NULL OR p_stop IS NULL THEN RAISE EXCEPTION 'invalid_request'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 20261220));
  SELECT reached, stamped INTO trip_reached, trip_stamped
    FROM public.yo_travel_trips WHERE user_id = p_user_id AND destination_id = p_destination FOR UPDATE;
  IF trip_reached IS NULL OR NOT (p_stop = ANY(trip_reached)) THEN outcome := 'not_reached';
  ELSIF p_stop = ANY(trip_stamped) THEN outcome := 'already';
  ELSE
    UPDATE public.yo_travel_trips SET stamped = stamped || p_stop, updated_at = now()
      WHERE user_id = p_user_id AND destination_id = p_destination;
    outcome := 'ok';
  END IF;
  RETURN pg_catalog.jsonb_build_object('result', outcome) || public.yo_travel_state(p_user_id, p_destination);
END;
$$;

REVOKE ALL ON FUNCTION public.yo_travel_state(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yo_travel_open(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yo_travel_depart(uuid, text, text[], text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yo_travel_stamp(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yo_travel_state(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yo_travel_open(uuid, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.yo_travel_depart(uuid, text, text[], text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yo_travel_stamp(uuid, text, text) TO service_role;
