-- "Something is waiting for you at the Café": at most one email per person per day.
-- Purely additive. Needs 20261229150000_cafe_conversation_state.sql (reading positions).
-- These functions never return a message, an introduction or an email address.
CREATE TABLE cafe_private.community_email_settings (
 profile_id uuid PRIMARY KEY REFERENCES cafe_private.community_members(profile_id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT true,
 -- Lets the link in an email switch emails off without signing in. It opens nothing else.
 unsubscribe_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 last_sent_at timestamptz,
 -- Newest event already announced: the same message is never announced twice.
 covered_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE cafe_private.community_email_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cafe_private.community_email_settings FROM PUBLIC,anon,authenticated,service_role;

-- One row per person and sender with something unseen in the last seven days.
-- "settled" is the newest event old enough (30 minutes) to deserve an email.
CREATE FUNCTION cafe_private.community_waiting(p_now timestamptz)
RETURNS TABLE(profile_id uuid,sender_id uuid,kind text,total bigint,settled timestamptz,newest timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH events AS (
  SELECT p.id AS profile_id,m.sender_id,'message'::text AS kind,m.created_at
  FROM cafe_private.community_connections c
  CROSS JOIN LATERAL (VALUES(c.requester_id),(c.recipient_id)) p(id)
  JOIN cafe_private.community_messages m ON m.connection_id=c.id AND m.sender_id<>p.id AND m.created_at>p_now-interval '7 days'
  LEFT JOIN cafe_private.community_reads r ON r.connection_id=c.id AND r.profile_id=p.id
  WHERE c.status='accepted' AND m.created_at>coalesce(greatest(r.read_at,r.counted_from),'-infinity')
  UNION ALL
  SELECT c.recipient_id,c.requester_id,'request',c.created_at
  FROM cafe_private.community_connections c WHERE c.status='pending' AND c.created_at>p_now-interval '7 days'
 ), grouped AS (
  SELECT e.profile_id,e.sender_id,e.kind,count(*) AS total,
   max(e.created_at) FILTER (WHERE e.created_at<=p_now-interval '30 minutes') AS settled,max(e.created_at) AS newest
  FROM events e GROUP BY e.profile_id,e.sender_id,e.kind
 )
 SELECT g.profile_id,g.sender_id,g.kind,g.total,g.settled,g.newest FROM grouped g
 WHERE cafe_private.community_ready(g.profile_id) AND cafe_private.community_ready(g.sender_id)
  AND NOT cafe_private.community_blocked(g.profile_id,g.sender_id);
$$;

-- Reserves one person for one email. The reservation is saved before sending, so two
-- schedulers, a retry or a timeout can lose an email but can never send it twice.
CREATE FUNCTION public.cafe_unread_email_claim_server() RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE n timestamptz; target uuid; token uuid; upto timestamptz; contacts jsonb; conversations bigint; messages bigint; requests bigint;
BEGIN
 PERFORM cafe_private.community_lock(); n:=clock_timestamp();
 SELECT w.profile_id INTO target FROM cafe_private.community_waiting(n) w
 LEFT JOIN cafe_private.community_email_settings s ON s.profile_id=w.profile_id
 WHERE w.settled>coalesce(s.covered_until,'-infinity') AND coalesce(s.enabled,true)
  AND coalesce(s.last_sent_at,'-infinity')<=n-interval '1 day'
  AND NOT cafe_private.community_online(w.profile_id,n)
 ORDER BY w.settled,w.profile_id LIMIT 1;
 IF target IS NULL THEN RETURN jsonb_build_object('ok',true,'email',NULL); END IF;

 SELECT max(w.newest),count(*) FILTER (WHERE w.kind='message'),coalesce(sum(w.total) FILTER (WHERE w.kind='message'),0),
  count(*) FILTER (WHERE w.kind='request')
 INTO upto,conversations,messages,requests FROM cafe_private.community_waiting(n) w WHERE w.profile_id=target;
 SELECT coalesce(jsonb_agg(jsonb_build_object('name',f.display_name,'messages',f.total) ORDER BY f.newest DESC,f.sender_id),'[]'::jsonb)
 INTO contacts FROM (SELECT m.display_name,w.total,w.newest,w.sender_id FROM cafe_private.community_waiting(n) w
  JOIN cafe_private.community_members m ON m.profile_id=w.sender_id
  WHERE w.profile_id=target AND w.kind='message' ORDER BY w.newest DESC,w.sender_id LIMIT 3) f;

 INSERT INTO cafe_private.community_email_settings AS s(profile_id,last_sent_at,covered_until,updated_at) VALUES(target,n,upto,n)
 ON CONFLICT(profile_id) DO UPDATE SET last_sent_at=excluded.last_sent_at,covered_until=excluded.covered_until,updated_at=excluded.updated_at
 RETURNING s.unsubscribe_token INTO token;
 RETURN jsonb_build_object('ok',true,'email',jsonb_build_object('memberId',target,
  'name',(SELECT m.display_name FROM cafe_private.community_members m WHERE m.profile_id=target),
  'contacts',contacts,'conversations',conversations,'messages',messages,'requests',requests,'unsubscribeToken',token,'claimedAt',n));
END $$;

-- The switch in "My profile". Without p_enabled it only reads the current choice.
CREATE FUNCTION public.cafe_unread_email_preference_server(p_actor_id uuid,p_enabled boolean DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM cafe_private.community_lock();
 PERFORM cafe_private.require_active_profile(p_actor_id);
 IF NOT cafe_private.community_ready(p_actor_id) THEN RETURN jsonb_build_object('ok',false,'code','agreement_required'); END IF;
 IF p_enabled IS NOT NULL THEN
  INSERT INTO cafe_private.community_email_settings(profile_id,enabled) VALUES(p_actor_id,p_enabled)
  ON CONFLICT(profile_id) DO UPDATE SET enabled=excluded.enabled,updated_at=clock_timestamp();
 END IF;
 RETURN jsonb_build_object('ok',true,'enabled',coalesce((SELECT s.enabled FROM cafe_private.community_email_settings s WHERE s.profile_id=p_actor_id),true));
EXCEPTION WHEN insufficient_privilege THEN RETURN jsonb_build_object('ok',false,'code','access_denied');
END $$;

-- The link in the email can only switch emails off. An unknown link gets the same answer.
CREATE FUNCTION public.cafe_unread_email_unsubscribe_server(p_token uuid) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE cafe_private.community_email_settings SET enabled=false,updated_at=clock_timestamp() WHERE unsubscribe_token=p_token AND enabled;
 RETURN jsonb_build_object('ok',true);
END $$;

REVOKE ALL ON FUNCTION cafe_private.community_waiting(timestamptz) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.cafe_unread_email_claim_server(),public.cafe_unread_email_preference_server(uuid,boolean),public.cafe_unread_email_unsubscribe_server(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cafe_unread_email_claim_server(),public.cafe_unread_email_preference_server(uuid,boolean),public.cafe_unread_email_unsubscribe_server(uuid) TO service_role;
