-- Signed-out visitors can read the board, but see "Mona K." instead of the full name.
create or replace function public.mask_recipient_name(full_name text)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select case
    when full_name is null or btrim(full_name) = '' then full_name
    when position(' ' in btrim(full_name)) = 0 then btrim(full_name)
    else split_part(btrim(full_name), ' ', 1) || ' ' ||
         upper(left(split_part(btrim(full_name), ' ', 2), 1)) || '.'
  end;
$$;

create or replace function public.get_pending_requests()
returns table (
  id uuid,
  recipient_name text,
  recipient_governorate text,
  recipient_city text,
  blood_group text,
  donation_date date,
  donation_time time without time zone
)
language sql
stable
security definer
set search_path to 'public'
as $$
  select r.id,
         case
           when auth.uid() is null then public.mask_recipient_name(r.recipient_name)
           else r.recipient_name
         end,
         r.recipient_governorate,
         r.recipient_city,
         r.blood_group,
         r.donation_date,
         r.donation_time
  from public.blood_donation_requests r
  where r.donation_status = 'pending'
  order by r.created_at desc;
$$;

-- The details include the hospital and address, so they need a session.
create or replace function public.get_request_details(p_id uuid)
returns table (
  id uuid,
  recipient_name text,
  recipient_governorate text,
  recipient_city text,
  hospital_name text,
  full_address text,
  blood_group text,
  donation_date date,
  donation_time time without time zone,
  request_message text,
  donation_status text
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  return query
    select r.id, r.recipient_name, r.recipient_governorate, r.recipient_city,
           r.hospital_name, r.full_address, r.blood_group, r.donation_date,
           r.donation_time, r.request_message, r.donation_status
    from public.blood_donation_requests r
    where r.id = p_id;
end;
$$;

revoke all on function public.get_request_details(uuid) from public, anon;
grant execute on function public.get_request_details(uuid) to authenticated;
