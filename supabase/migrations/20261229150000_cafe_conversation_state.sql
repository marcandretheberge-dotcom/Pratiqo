-- Unread counts, "seen" and reactions for the people-first Cafe.
-- Additive and order-independent: the two public RPC names keep their signature,
-- so the site works before and after this migration, whichever ships first.
-- The reviewed functions move unchanged to cafe_private and are called from here.
CREATE TABLE cafe_private.community_reads (
 connection_id uuid NOT NULL REFERENCES cafe_private.community_connections(id) ON DELETE CASCADE,
 profile_id uuid NOT NULL REFERENCES cafe_private.community_members(profile_id) ON DELETE CASCADE,
 -- NULL until the person really opens the conversation: "seen" is never guessed.
 read_at timestamptz,
 counted_from timestamptz NOT NULL DEFAULT '-infinity',
 PRIMARY KEY(connection_id,profile_id)
);
CREATE TABLE cafe_private.community_reactions (
 message_id uuid NOT NULL REFERENCES cafe_private.community_messages(id) ON DELETE CASCADE,
 profile_id uuid NOT NULL REFERENCES cafe_private.community_members(profile_id) ON DELETE CASCADE,
 reaction text NOT NULL CHECK (reaction IN ('like','love','laugh','wow','sad','thanks')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(message_id,profile_id)
);
CREATE INDEX cafe_reactions_profile ON cafe_private.community_reactions(profile_id);
CREATE INDEX cafe_reads_profile ON cafe_private.community_reads(profile_id);
ALTER TABLE cafe_private.community_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE cafe_private.community_reactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cafe_private.community_reads,cafe_private.community_reactions FROM PUBLIC,anon,authenticated,service_role;

-- Messages sent before this migration are not announced as unread, and not claimed as seen.
INSERT INTO cafe_private.community_reads(connection_id,profile_id,counted_from)
 SELECT c.id,p.id,now() FROM cafe_private.community_connections c
 CROSS JOIN LATERAL (VALUES(c.requester_id),(c.recipient_id)) p(id) WHERE c.status='accepted';

ALTER FUNCTION public.cafe_community_people_snapshot_server(uuid,uuid) SET SCHEMA cafe_private;
ALTER FUNCTION cafe_private.cafe_community_people_snapshot_server(uuid,uuid) RENAME TO community_people_snapshot_base;
ALTER FUNCTION public.cafe_community_people_command_server(uuid,text,jsonb) SET SCHEMA cafe_private;
ALTER FUNCTION cafe_private.cafe_community_people_command_server(uuid,text,jsonb) RENAME TO community_people_command_base;
REVOKE ALL ON FUNCTION cafe_private.community_people_snapshot_base(uuid,uuid),cafe_private.community_people_command_base(uuid,text,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION cafe_private.community_conversation_state(p_actor uuid,p_connection uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
  'unread',(SELECT count(*) FROM (SELECT 1 FROM cafe_private.community_messages m
    WHERE m.connection_id=p_connection AND m.sender_id<>p_actor AND m.created_at>coalesce(
     (SELECT greatest(r.read_at,r.counted_from) FROM cafe_private.community_reads r WHERE r.connection_id=p_connection AND r.profile_id=p_actor),'-infinity')
    LIMIT 100) unread),
  'lastMessage',(SELECT jsonb_build_object('body',left(m.body,160),'createdAt',m.created_at,'mine',m.sender_id=p_actor)
    FROM cafe_private.community_messages m WHERE m.connection_id=p_connection ORDER BY m.created_at DESC,m.id DESC LIMIT 1));
$$;
CREATE FUNCTION cafe_private.community_reactions_json(p_actor uuid,p_message uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('reaction',g.reaction,'count',g.total,'mine',g.mine) ORDER BY g.total DESC,g.first_at,g.reaction),'[]'::jsonb)
 FROM (SELECT x.reaction,count(*) total,bool_or(x.profile_id=p_actor) mine,min(x.created_at) first_at
  FROM cafe_private.community_reactions x WHERE x.message_id=p_message AND NOT cafe_private.community_blocked(p_actor,x.profile_id)
  GROUP BY x.reaction) g;
$$;

CREATE FUNCTION public.cafe_community_people_snapshot_server(p_actor_id uuid,p_room_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; friends jsonb; messages jsonb;
BEGIN
 PERFORM cafe_private.community_lock();
 result:=cafe_private.community_people_snapshot_base(p_actor_id,p_room_id);
 IF result->>'ok' IS DISTINCT FROM 'true' OR result->'me'='null'::jsonb THEN RETURN result; END IF;
 SELECT coalesce(jsonb_agg(f.item||CASE WHEN f.item->>'status'='accepted'
   THEN cafe_private.community_conversation_state(p_actor_id,(f.item->>'id')::uuid) ELSE '{}'::jsonb END ORDER BY f.position),'[]'::jsonb)
  INTO friends FROM jsonb_array_elements(result->'friends') WITH ORDINALITY f(item,position);
 result:=result||jsonb_build_object('friends',friends);
 -- The base already refused this room, or selected only the messages this person may read.
 IF jsonb_typeof(result->'room')='object' THEN
  SELECT coalesce(jsonb_agg(m.item||jsonb_build_object('reactions',cafe_private.community_reactions_json(p_actor_id,(m.item->>'id')::uuid)) ORDER BY m.position),'[]'::jsonb)
   INTO messages FROM jsonb_array_elements(result->'room'->'messages') WITH ORDINALITY m(item,position);
  result:=jsonb_set(result,'{room,messages}',messages);
  IF result->'room'->>'kind'='direct' THEN
   result:=jsonb_set(result,'{room,peerReadAt}',coalesce((SELECT to_jsonb(r.read_at) FROM cafe_private.community_reads r
    WHERE r.connection_id=p_room_id AND r.profile_id<>p_actor_id),'null'::jsonb));
  END IF;
 END IF;
 RETURN result;
END $$;

CREATE FUNCTION public.cafe_community_people_command_server(p_actor_id uuid,p_action text,p_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE m cafe_private.community_messages%ROWTYPE; rid uuid; mid uuid; n timestamptz; chosen text;
BEGIN
 IF p_action NOT IN ('conversation.read','message.react') THEN
  RETURN cafe_private.community_people_command_base(p_actor_id,p_action,p_payload);
 END IF;
 PERFORM cafe_private.community_lock(); n:=clock_timestamp();
 PERFORM cafe_private.require_active_profile(p_actor_id);
 IF NOT cafe_private.community_ready(p_actor_id) THEN RETURN jsonb_build_object('ok',false,'code','agreement_required'); END IF;
 rid:=(p_payload->>'roomId')::uuid; mid:=(p_payload->>'messageId')::uuid;
 IF rid IS NULL OR mid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','invalid_request'); END IF;
 SELECT * INTO m FROM cafe_private.community_messages WHERE id=mid AND (connection_id=rid OR room_id=rid);
 -- One answer for "not yours" and "does not exist": message ids reveal nothing.
 IF m.id IS NULL OR NOT (CASE WHEN m.connection_id IS NOT NULL THEN cafe_private.community_direct_allowed(p_actor_id,rid)
   ELSE cafe_private.community_in_room(p_actor_id,rid,n) AND NOT cafe_private.community_blocked(p_actor_id,m.sender_id)
    AND EXISTS(SELECT 1 FROM cafe_private.community_memberships own WHERE own.room_id=rid AND own.profile_id=p_actor_id
     AND own.joined_at<=m.created_at AND (own.left_at IS NULL OR own.left_at>=m.created_at)) END)
  THEN RETURN jsonb_build_object('ok',false,'code','message_not_found'); END IF;
 IF p_action='conversation.read' THEN
  IF m.connection_id IS NULL THEN RETURN jsonb_build_object('ok',false,'code','not_allowed'); END IF;
  INSERT INTO cafe_private.community_reads(connection_id,profile_id,read_at) VALUES(rid,p_actor_id,m.created_at)
   ON CONFLICT(connection_id,profile_id) DO UPDATE SET read_at=greatest(cafe_private.community_reads.read_at,excluded.read_at);
  RETURN jsonb_build_object('ok',true);
 END IF;
 chosen:=p_payload->>'reaction';
 IF chosen IS NULL THEN DELETE FROM cafe_private.community_reactions WHERE message_id=mid AND profile_id=p_actor_id;
 ELSE INSERT INTO cafe_private.community_reactions(message_id,profile_id,reaction,created_at) VALUES(mid,p_actor_id,chosen,n)
   ON CONFLICT(message_id,profile_id) DO UPDATE SET reaction=excluded.reaction,created_at=excluded.created_at
   WHERE cafe_private.community_reactions.reaction<>excluded.reaction; END IF;
 RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN invalid_text_representation OR check_violation OR not_null_violation THEN RETURN jsonb_build_object('ok',false,'code','invalid_request');
 WHEN insufficient_privilege THEN RETURN jsonb_build_object('ok',false,'code','access_denied');
END $$;

REVOKE ALL ON FUNCTION cafe_private.community_conversation_state(uuid,uuid),cafe_private.community_reactions_json(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.cafe_community_people_snapshot_server(uuid,uuid),public.cafe_community_people_command_server(uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cafe_community_people_snapshot_server(uuid,uuid),public.cafe_community_people_command_server(uuid,text,jsonb) TO service_role;
