-- Scheduler v2 integration candidate. Isolated test only; NOT a production migration.
-- Install after the pilot schemas and docs/yo/srs-active-owner.sql in the isolated database.
-- Promotion requires verified grading and capture from actual lessons. No XP or teacher-summary access.
BEGIN;
CREATE TABLE IF NOT EXISTS public.yo_srs_v2_items (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 language text NOT NULL CHECK(language IN ('it','en','fr','es','de','pt','ja','zh')),
 item_id text NOT NULL CHECK(item_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$'),
 revision uuid NOT NULL DEFAULT gen_random_uuid(),
 stage integer NOT NULL CHECK(stage BETWEEN 0 AND 8),
 attempts integer NOT NULL CHECK(attempts BETWEEN 1 AND 100000),
 last_event_at bigint NOT NULL CHECK(last_event_at BETWEEN 0 AND 9007191478740991),
 due_at bigint,
 completed boolean NOT NULL,
 independent boolean NOT NULL,
 mastered_ever boolean NOT NULL,
 anchored_ever boolean NOT NULL,
 PRIMARY KEY(user_id,language,item_id),
 CHECK(NOT independent OR completed),
 CHECK(stage=0 OR independent),
 CHECK(stage<=attempts),
 CHECK(stage<4 OR mastered_ever),
 CHECK(stage<>8 OR anchored_ever),
 CHECK((stage=8 AND due_at IS NULL) OR (stage<8 AND due_at IS NOT NULL AND due_at>=last_event_at AND due_at<=last_event_at+7776000000))
);
CREATE INDEX IF NOT EXISTS yo_srs_v2_due_idx ON public.yo_srs_v2_items(user_id,language,due_at) WHERE due_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.yo_srs_v2_receipts (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 event_id uuid NOT NULL,
 language text NOT NULL,
 item_id text NOT NULL,
 occurred_at bigint NOT NULL CHECK(occurred_at>=0),
 kind text NOT NULL CHECK(kind IN ('attempt','exposure')),
 correct boolean,
 assisted boolean,
 production boolean,
 first_attempt boolean,
 double_failure boolean,
 PRIMARY KEY(user_id,event_id),
 CHECK((kind='attempt' AND correct IS NOT NULL AND assisted IS NOT NULL AND production IS NOT NULL AND first_attempt IS NOT NULL AND double_failure IS NOT NULL) OR
       (kind='exposure' AND correct IS NULL AND assisted IS NULL AND production IS NULL AND first_attempt IS NULL AND double_failure IS NULL))
);
-- Upgrade earlier test databases in place. A lesson reveal can precede the
-- first graded answer and its scheduled card. All receipts belong to the owner.
ALTER TABLE public.yo_srs_v2_receipts
  ADD COLUMN IF NOT EXISTS attempt_item_id text GENERATED ALWAYS AS (CASE WHEN kind='attempt' THEN item_id END) STORED,
  DROP CONSTRAINT IF EXISTS yo_srs_v2_receipts_user_id_language_item_id_fkey,
  DROP CONSTRAINT IF EXISTS yo_srs_v2_receipt_attempt_item_fk,
  DROP CONSTRAINT IF EXISTS yo_srs_v2_receipt_identity;
ALTER TABLE public.yo_srs_v2_receipts
  ADD CONSTRAINT yo_srs_v2_receipt_attempt_item_fk FOREIGN KEY(user_id,language,attempt_item_id)
    REFERENCES public.yo_srs_v2_items(user_id,language,item_id) ON DELETE CASCADE,
  ADD CONSTRAINT yo_srs_v2_receipt_identity CHECK(language IN ('it','en','fr','es','de','pt','ja','zh')
    AND item_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$');
CREATE INDEX IF NOT EXISTS yo_srs_v2_exposure_history_idx ON public.yo_srs_v2_receipts(user_id,language,item_id,occurred_at) WHERE kind='exposure';
CREATE TABLE IF NOT EXISTS public.yo_srs_v2_milestones (
 user_id uuid NOT NULL,
 language text NOT NULL,
 item_id text NOT NULL,
 milestone text NOT NULL CHECK(milestone IN ('mastery','anchored')),
 event_id uuid NOT NULL,
 PRIMARY KEY(user_id,language,item_id,milestone),
 FOREIGN KEY(user_id,language,item_id) REFERENCES public.yo_srs_v2_items(user_id,language,item_id) ON DELETE CASCADE,
 FOREIGN KEY(user_id,event_id) REFERENCES public.yo_srs_v2_receipts(user_id,event_id) ON DELETE CASCADE
);
ALTER TABLE public.yo_srs_v2_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yo_srs_v2_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yo_srs_v2_milestones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.yo_srs_v2_items,public.yo_srs_v2_receipts,public.yo_srs_v2_milestones FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.yo_srs_v2_items TO service_role;
GRANT SELECT,INSERT ON public.yo_srs_v2_receipts,public.yo_srs_v2_milestones TO service_role;

-- Apply the same locked profile/auth checks as the existing review pilot to
-- every write, including a first exposure with no scheduled review card.
CREATE OR REPLACE TRIGGER yo_active_review_owner BEFORE INSERT OR UPDATE ON public.yo_srs_v2_items
  FOR EACH ROW EXECUTE FUNCTION yo_srs_private.require_active_owner();
CREATE OR REPLACE TRIGGER yo_active_review_owner BEFORE INSERT OR UPDATE ON public.yo_srs_v2_receipts
  FOR EACH ROW EXECUTE FUNCTION yo_srs_private.require_active_owner();
CREATE OR REPLACE TRIGGER yo_active_review_owner BEFORE INSERT OR UPDATE ON public.yo_srs_v2_milestones
  FOR EACH ROW EXECUTE FUNCTION yo_srs_private.require_active_owner();

CREATE OR REPLACE FUNCTION public.yo_srs_v2_commit(
 p_user_id uuid, p_event_id uuid, p_language text, p_item_id text,
 p_revision uuid, p_event jsonb, p_record jsonb, p_milestones text[]
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
 old_revision uuid;
 old_item public.yo_srs_v2_items%ROWTYPE;
 receipt public.yo_srs_v2_receipts%ROWTYPE;
 event_at bigint;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text,93125));
 SELECT * INTO receipt FROM public.yo_srs_v2_receipts WHERE user_id=p_user_id AND event_id=p_event_id;
 event_at := (p_event->>'at')::bigint;
 IF event_at IS NULL OR event_at NOT BETWEEN 0 AND 9007191478740991 THEN RAISE EXCEPTION 'invalid_event_time'; END IF;
 IF FOUND THEN
   IF receipt.language=p_language AND receipt.item_id=p_item_id AND receipt.occurred_at=event_at AND receipt.kind=p_event->>'kind'
     AND receipt.correct IS NOT DISTINCT FROM (p_event->>'correct')::boolean
     AND receipt.assisted IS NOT DISTINCT FROM (p_event->>'assisted')::boolean
     AND receipt.production IS NOT DISTINCT FROM (p_event->>'production')::boolean
     AND receipt.first_attempt IS NOT DISTINCT FROM (p_event->>'firstAttempt')::boolean
     AND receipt.double_failure IS NOT DISTINCT FROM (p_event->>'doubleFailure')::boolean
   THEN RETURN 'duplicate'; ELSE RETURN 'receipt_conflict'; END IF;
 END IF;
 SELECT * INTO old_item FROM public.yo_srs_v2_items WHERE user_id=p_user_id AND language=p_language AND item_id=p_item_id;
 old_revision:=old_item.revision;
 IF old_revision IS DISTINCT FROM p_revision THEN RETURN 'conflict'; END IF;
 IF p_event->>'kind'='exposure' AND pg_catalog.cardinality(p_milestones)>0 THEN RAISE EXCEPTION 'exposure_milestone'; END IF;
 IF p_record IS NULL THEN
   IF p_event->>'kind' IS DISTINCT FROM 'exposure' THEN RETURN 'ignored'; END IF;
   -- Keep first, simultaneous and late exposures in history without making a
   -- card due or moving a newer card. A newer reveal of a scheduled item must
   -- carry the recalculated deadline, in the same transaction as the receipt.
   IF old_revision IS NOT NULL AND event_at>old_item.last_event_at THEN RAISE EXCEPTION 'missing_exposure_state'; END IF;
 ELSE
   IF (p_record->>'version')::int IS DISTINCT FROM 2 OR (p_record->>'lastEventAt')::bigint IS DISTINCT FROM event_at THEN RAISE EXCEPTION 'record_mismatch'; END IF;
   IF old_revision IS NOT NULL AND event_at<=old_item.last_event_at THEN RETURN 'stale'; END IF;
   IF old_revision IS NOT NULL AND ((old_item.mastered_ever AND NOT (p_record->>'masteredEver')::boolean) OR (old_item.anchored_ever AND NOT (p_record->>'anchoredEver')::boolean)) THEN RAISE EXCEPTION 'milestone_regression'; END IF;
   IF p_event->>'kind'='exposure' AND (
     old_revision IS NULL OR (p_record->>'stage')::int IS DISTINCT FROM old_item.stage OR
     (p_record->>'attempts')::int IS DISTINCT FROM old_item.attempts OR
     (p_record->>'completed')::boolean IS DISTINCT FROM old_item.completed OR
     (p_record->>'independent')::boolean IS DISTINCT FROM old_item.independent OR
     (p_record->>'masteredEver')::boolean IS DISTINCT FROM old_item.mastered_ever OR
     (p_record->>'anchoredEver')::boolean IS DISTINCT FROM old_item.anchored_ever)
   THEN RAISE EXCEPTION 'exposure_changed_grade'; END IF;
   IF 'mastery'=ANY(p_milestones) AND ((p_record->>'stage')::int<>4 OR COALESCE(old_item.mastered_ever,false)) THEN RAISE EXCEPTION 'invalid_mastery'; END IF;
   IF 'anchored'=ANY(p_milestones) AND ((p_record->>'stage')::int<>8 OR COALESCE(old_item.anchored_ever,false)) THEN RAISE EXCEPTION 'invalid_anchor'; END IF;
   INSERT INTO public.yo_srs_v2_items(user_id,language,item_id,stage,attempts,last_event_at,due_at,completed,independent,mastered_ever,anchored_ever)
   VALUES(p_user_id,p_language,p_item_id,(p_record->>'stage')::int,(p_record->>'attempts')::int,event_at,(p_record->>'dueAt')::bigint,(p_record->>'completed')::boolean,(p_record->>'independent')::boolean,(p_record->>'masteredEver')::boolean,(p_record->>'anchoredEver')::boolean)
   ON CONFLICT(user_id,language,item_id) DO UPDATE SET revision=pg_catalog.gen_random_uuid(),stage=EXCLUDED.stage,attempts=EXCLUDED.attempts,last_event_at=EXCLUDED.last_event_at,due_at=EXCLUDED.due_at,completed=EXCLUDED.completed,independent=EXCLUDED.independent,mastered_ever=EXCLUDED.mastered_ever,anchored_ever=EXCLUDED.anchored_ever;
 END IF;
 INSERT INTO public.yo_srs_v2_receipts(user_id,event_id,language,item_id,occurred_at,kind,correct,assisted,production,first_attempt,double_failure)
 VALUES(p_user_id,p_event_id,p_language,p_item_id,event_at,p_event->>'kind',(p_event->>'correct')::boolean,(p_event->>'assisted')::boolean,(p_event->>'production')::boolean,(p_event->>'firstAttempt')::boolean,(p_event->>'doubleFailure')::boolean);
 INSERT INTO public.yo_srs_v2_milestones(user_id,language,item_id,milestone,event_id)
 SELECT p_user_id,p_language,p_item_id,m,p_event_id FROM pg_catalog.unnest(p_milestones) AS m ON CONFLICT DO NOTHING;
 RETURN 'recorded';
END;
$$;
REVOKE ALL ON FUNCTION public.yo_srs_v2_commit(uuid,uuid,text,text,uuid,jsonb,jsonb,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.yo_srs_v2_commit(uuid,uuid,text,text,uuid,jsonb,jsonb,text[]) TO service_role;
COMMIT;
