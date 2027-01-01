-- Only the shared public stop in each course. No text, drafts, tickets, audio or
-- review cards. The API supplies the verified account after its consent check.
create table public.yo_journey_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  destination text not null check (destination in ('it', 'uy')),
  revision bigint not null default 1 check (revision between 1 and 9007199254740991),
  progress jsonb not null,
  primary key (user_id, destination)
);
alter table public.yo_journey_progress enable row level security;
-- Direct API access stays denied even if table grants change later.
create policy yo_journey_progress_no_direct_access on public.yo_journey_progress
  as restrictive for all to anon, authenticated using (false) with check (false);
revoke all on public.yo_journey_progress from public, anon, authenticated, service_role;
grant select, insert (user_id, destination, progress), update (revision, progress)
  on public.yo_journey_progress to service_role;

-- Guard every write, including a stale device's first attempt to create a row.
-- Validate JSON values before casting. Numbers written as strings are rejected.
create function public.yo_journey_progress_guard()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  data jsonb := new.progress;
  prior jsonb := case when tg_op = 'UPDATE' then old.progress end;
  allowed_keys text[] := array['v','days','stamp','sets','dialogues','rounds'];
  lengths int[] := case new.destination when 'it' then array[9,11,11,8,8] else array[11,10,10,7,11] end;
  latest bigint := floor(extract(epoch from statement_timestamp()) * 1000)::bigint + 300000;
  item jsonb;
  previous jsonb;
  field text;
  bound int;
  last_id int;
  count_rounds int;
  answers jsonb;
  completed bigint;
  due bigint := 1;
begin
  if tg_op = 'UPDATE' and new.revision <> old.revision + 1 then
    raise exception 'invalid journey revision' using errcode = '22023';
  end if;
  if data is null or octet_length(data::text) > 65536 or jsonb_typeof(data) <> 'object'
    or not (data ?& allowed_keys) or data - allowed_keys <> '{}'::jsonb
    or (data->'v')::text <> '1' or (data->'stamp')::text !~ '^(0|[1-9][0-9]{0,15})$'
    or jsonb_typeof(data->'days') <> 'array' or jsonb_array_length(data->'days') <> 5
    or jsonb_typeof(data->'rounds') <> 'array' or jsonb_array_length(data->'rounds') > 4 then
    raise exception 'invalid journey progress' using errcode = '22023';
  end if;
  if (data->>'stamp')::bigint > latest
    or (prior->'stamp' <> '0'::jsonb and prior->'stamp' <> data->'stamp') then
    raise exception 'invalid journey stamp' using errcode = '22023';
  end if;

  for i in 0..4 loop
    item := data->'days'->i;
    previous := prior->'days'->i;
    if jsonb_typeof(item) <> 'array' or jsonb_array_length(item) <> 2
      or (item->0)::text !~ '^(0|[1-9][0-9]?)$' or (item->1)::text not in ('0','1') then
      raise exception 'invalid journey day' using errcode = '22023';
    end if;
    if (item->>0)::int > lengths[i+1]
      or (item->>1 = '1' and (item->>0)::int <> lengths[i+1])
      or (data->>'stamp' <> '0' and item->>1 <> '1')
      or item->0 < previous->0 or item->1 < previous->1 then
      raise exception 'inconsistent journey day' using errcode = '22023';
    end if;
  end loop;

  for field, bound in values ('sets', 99), ('dialogues', 15) loop
    if jsonb_typeof(data->field) <> 'array' or jsonb_array_length(data->field) > bound + 1
      or not ((data->field) @> (prior->field)) then
      raise exception 'invalid journey list' using errcode = '22023';
    end if;
    last_id := -1;
    for item in select value from jsonb_array_elements(data->field) loop
      if item::text !~ '^(0|[1-9][0-9]?)$' then
        raise exception 'invalid journey id' using errcode = '22023';
      end if;
      if item::int <= last_id or item::int > bound then
        raise exception 'unordered or out-of-range journey id' using errcode = '22023';
      end if;
      last_id := item::int;
    end loop;
  end loop;

  count_rounds := jsonb_array_length(data->'rounds');
  if count_rounds < jsonb_array_length(prior->'rounds') then
    raise exception 'lost journey round' using errcode = '22023';
  end if;
  for i in 0..(count_rounds - 1) loop
    item := data->'rounds'->i;
    previous := prior->'rounds'->i;
    answers := item->1;
    bound := case when i = 0 then 6 else 2 end;
    if jsonb_typeof(item) <> 'array' or jsonb_array_length(item) <> 2
      or (item->0)::text !~ '^(0|[1-9][0-9]{0,15})$'
      or jsonb_typeof(answers) <> 'array' or jsonb_array_length(answers) not between 1 and bound
      or exists (select 1 from jsonb_array_elements(answers) where value::text not in ('0','1')) then
      raise exception 'invalid journey round' using errcode = '22023';
    end if;
    completed := (item->>0)::bigint;
    if (completed = 0) <> (jsonb_array_length(answers) < bound)
      or (completed = 0 and (i <> count_rounds - 1 or due > latest))
      or (completed > 0 and completed not between due and latest) then
      raise exception 'invalid journey schedule' using errcode = '22023';
    end if;
    -- The first answer at each position is immutable. Comparing with @>
    -- would silently ignore repeated answers and their order.
    if previous is not null and (
      (previous->>0 <> '0' and previous <> item) or exists (
        select 1 from jsonb_array_elements(previous->1) with ordinality as a(answer, pos)
        where a.answer is distinct from answers->(a.pos::int - 1)
      )
    ) then
      raise exception 'changed journey answers' using errcode = '22023';
    end if;
    -- The next interval starts on actual completion, even after a late return.
    due := completed + (case when i = 2 then 16 else 7 end) * 86400000::bigint;
  end loop;
  return new;
end;
$$;
revoke all on function public.yo_journey_progress_guard() from public, anon, authenticated, service_role;
create trigger yo_journey_progress_before_write before insert or update on public.yo_journey_progress
  for each row execute function public.yo_journey_progress_guard();

-- A null payload is a read (no row created). Only the first insert wins.
-- A second writer receives the latest snapshot to re-merge and retry.
create function public.yo_journey_progress_exchange(
  p_user_id uuid, p_destination text, p_revision bigint, p_progress jsonb
) returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  saved public.yo_journey_progress%rowtype;
  applied boolean := false;
begin
  if p_user_id is null or p_destination is null or p_destination not in ('it','uy')
    or p_revision is null or p_revision not between 0 and 9007199254740991
    or (p_progress is null and p_revision <> 0) then
    raise exception 'invalid journey request' using errcode = '22023';
  end if;
  if p_progress is not null and p_revision = 0 then
    insert into public.yo_journey_progress(user_id,destination,progress)
      values (p_user_id,p_destination,p_progress)
      on conflict (user_id,destination) do nothing returning * into saved;
    applied := found;
  elsif p_progress is not null then
    select * into saved from public.yo_journey_progress
      where user_id = p_user_id and destination = p_destination for update;
    if found and saved.revision = p_revision then
      if saved.progress <> p_progress then
        update public.yo_journey_progress set progress = p_progress, revision = revision + 1
          where user_id = p_user_id and destination = p_destination returning * into saved;
      end if;
      applied := true;
    end if;
  end if;
  if not applied then
    select * into saved from public.yo_journey_progress
      where user_id = p_user_id and destination = p_destination;
  end if;
  return jsonb_build_object('revision',coalesce(saved.revision,0),'progress',saved.progress,'applied',applied);
end;
$$;
revoke all on function public.yo_journey_progress_exchange(uuid,text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.yo_journey_progress_exchange(uuid,text,bigint,jsonb) to service_role;
