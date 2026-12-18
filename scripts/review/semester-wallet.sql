-- Isolated two-course rehearsal only. Not a production migration or a proof of purchase.
-- The caller supplies ticket IDs, never an account ID, grant, balance, price or timestamp.
create schema if not exists yo_review;
revoke all on schema yo_review from public;
create table yo_review.wallet (
  owner uuid primary key references auth.users(id) on delete cascade,
  entries jsonb not null check (jsonb_typeof(entries) = 'array' and jsonb_array_length(entries)>0)
);
alter table yo_review.wallet enable row level security;
revoke all on yo_review.wallet from public, anon, authenticated;

create function public.yo_review_travel_sync(p_scope text, p_tickets text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  now_ms bigint;
  ledger jsonb;
  available integer;
  ticket text;
  cost integer;
  period timestamp;
  grant_key text;
  course text;
begin
  if actor is null or p_scope is distinct from
      encode(sha256(convert_to('pratiqo:offline:' || actor::text, 'UTF8')), 'hex') then
    raise exception 'wrong_account';
  end if;
  if p_tickets is null or cardinality(p_tickets)>112 or coalesce(array_ndims(p_tickets),1)<>1 then
    raise exception 'invalid_request';
  end if;
  insert into yo_review.wallet(owner,entries)
    values (actor,jsonb_build_array(jsonb_build_object('id','welcome','amount',2000,
      'at',floor(extract(epoch from clock_timestamp())*1000)::bigint)))
    on conflict (owner) do nothing;
  select entries into strict ledger from yo_review.wallet where owner=actor for update;
  now_ms := floor(extract(epoch from clock_timestamp())*1000)::bigint;
  if ledger->0->>'id' is distinct from 'welcome' or (ledger->0->>'amount')::int is distinct from 2000
    or (ledger->-1->>'at')::bigint > now_ms then raise exception 'invalid_ledger'; end if;

  for period in select generate_series(
    date_trunc('month', to_timestamp((ledger->0->>'at')::bigint/1000.0) at time zone 'UTC') + interval '1 month',
    date_trunc('month', to_timestamp(now_ms/1000.0) at time zone 'UTC'), interval '1 month')
  loop
    grant_key := 'month:' || to_char(period,'YYYY-MM');
    if not ledger @> jsonb_build_array(jsonb_build_object('id',grant_key)) then
      ledger := ledger || jsonb_build_object('id',grant_key,'amount',200,
        'at',extract(epoch from period at time zone 'UTC')::bigint*1000);
    end if;
  end loop;
  select sum((item->>'amount')::integer) into available from jsonb_array_elements(ledger) item;
  foreach ticket in array p_tickets loop
    if ticket is null or ticket !~ '^(flight:(italian|espagnol)-course|trip:(italian|espagnol)-course:u(0[2-9]|1[0-2]))$'
      then raise exception 'invalid_ticket'; end if;
    if ledger @> jsonb_build_array(jsonb_build_object('id',ticket)) then continue; end if;
    course := split_part(ticket,':',2);
    if ticket like 'flight:%' then
      cost := 1500;
    else
      if not ledger @> jsonb_build_array(jsonb_build_object('id','flight:' || course))
        then raise exception 'missing_flight'; end if;
      cost := 200;
    end if;
    if available < cost then raise exception 'insufficient_coins'; end if;
    available := available - cost;
    ledger := ledger || jsonb_build_object('id',ticket,'amount',-cost,'at',now_ms);
  end loop;
  update yo_review.wallet set entries=ledger where owner=actor and entries is distinct from ledger;
  return ledger;
end;
$$;
revoke all on function public.yo_review_travel_sync(text,text[]) from public, anon;
grant execute on function public.yo_review_travel_sync(text,text[]) to authenticated;
