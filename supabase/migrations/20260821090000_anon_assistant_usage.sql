-- Daily limit for signed-out visitors, counted by a hash of their IP address.
create table public.assistant_anon_usage (
  client_key text not null,
  day date not null default (now() at time zone 'utc')::date,
  request_count integer not null default 0,
  primary key (client_key, day)
);

alter table public.assistant_anon_usage enable row level security;

-- No policies: only the function below touches this table.

-- Lower than the signed-in limit, because offices and mobile networks share an IP.
create function public.bump_anon_assistant_usage(p_client_key text)
returns table (allowed boolean, used integer, daily_limit integer)
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_limit constant integer := 10;
  v_count integer;
begin
  if p_client_key is null or length(p_client_key) = 0 then
    raise exception 'client key required';
  end if;

  insert into public.assistant_anon_usage as u (client_key, day, request_count)
  values (p_client_key, (now() at time zone 'utc')::date, 1)
  on conflict (client_key, day)
  do update set request_count = u.request_count + 1
  returning u.request_count into v_count;

  return query select v_count <= v_limit, v_count, v_limit;
end;
$$;

-- Service role only, or a caller could pass a new key each time.
revoke all on function public.bump_anon_assistant_usage(text) from public, anon, authenticated;
grant execute on function public.bump_anon_assistant_usage(text) to service_role;

create index assistant_anon_usage_day_idx on public.assistant_anon_usage (day);
