-- Private, ungraded review calendar. No answers, scores, entitlements or notes.
create table public.yo_journey_reviews (
  user_id uuid not null references auth.users(id) on delete cascade,
  destination text not null check (destination in ('it','uy')),
  card_key text not null check (card_key ~ '^(v([1-9][0-9]?|[1-4][0-9]{2}|500)|[sp]([1-9]|1[0-6])-[0-4]-(0|[1-9][0-9]?)-[01])$'),
  revision bigint not null default 1 check (revision between 1 and 9007199254740991),
  box smallint not null check (box between 0 and 7),
  due_ms bigint not null check (due_ms between 0 and 8000000000000000 and (box=7)=(due_ms=0)),
  primary key (user_id,destination,card_key)
);

alter table public.yo_journey_reviews enable row level security;
revoke all on public.yo_journey_reviews from public, anon, authenticated, service_role;
grant select, insert, update on public.yo_journey_reviews to service_role;

-- The API supplies the verified user. Per-card revisions allow unrelated
-- changes to commute. Retain a tombstone for a completed 90-day cycle.
create function public.yo_journey_reviews_exchange(p_user_id uuid, p_destination text, p_changes jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  result jsonb;
begin
  if p_user_id is null or p_destination is null or p_destination not in ('it','uy')
    or p_changes is null or jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) > 2000 then
    raise exception 'invalid review request' using errcode='22023';
  end if;
  if jsonb_array_length(p_changes)>0 then
    -- Serialize writers for this learner/course only, including first inserts.
    perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_destination, 0));
    if exists (
      select 1 from jsonb_array_elements(p_changes) as c(row_data)
      where jsonb_typeof(row_data)<>'array' or jsonb_array_length(row_data)<>4
        or jsonb_typeof(row_data->0)<>'string'
        or not (row_data->>1 ~ '^(0|[1-9][0-9]{0,15})$' and row_data->>2 ~ '^[0-7]$'
                and row_data->>3 ~ '^(0|[1-9][0-9]{0,15})$')
        or jsonb_typeof(row_data->1)<>'number' or jsonb_typeof(row_data->2)<>'number'
        or jsonb_typeof(row_data->3)<>'number'
    ) or (select count(distinct row_data->>0) from jsonb_array_elements(p_changes) as c(row_data))
         <> jsonb_array_length(p_changes) then
      raise exception 'invalid review card' using errcode='22023';
    end if;
    -- Update only matching revisions. Never insert a stale update for a
    -- missing card, or use a create to overwrite an existing card.
    update public.yo_journey_reviews as r
    set revision=r.revision+1, box=(c.row_data->>2)::smallint, due_ms=(c.row_data->>3)::bigint
    from jsonb_array_elements(p_changes) as c(row_data)
    where r.user_id=p_user_id and r.destination=p_destination
      and r.card_key=c.row_data->>0 and r.revision=(c.row_data->>1)::bigint;
    insert into public.yo_journey_reviews(user_id,destination,card_key,box,due_ms)
      select p_user_id,p_destination,row_data->>0,(row_data->>2)::smallint,(row_data->>3)::bigint
      from jsonb_array_elements(p_changes) as c(row_data)
      where (row_data->>1)::bigint=0
      on conflict (user_id,destination,card_key) do nothing;
  end if;
  select coalesce(jsonb_agg(jsonb_build_array(card_key,revision,box,due_ms) order by card_key),'[]'::jsonb)
    into result from public.yo_journey_reviews where user_id=p_user_id and destination=p_destination;
  if jsonb_array_length(result)>2000 then
    raise exception 'calendar capacity exceeded' using errcode='22023';
  end if;
  return result;
end;
$$;
revoke all on function public.yo_journey_reviews_exchange(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.yo_journey_reviews_exchange(uuid,text,jsonb) to service_role;
