-- An owner can update a request but not hand it to another account.
drop policy if exists "owner or admin can update requests" on public.blood_donation_requests;

create policy "owner or admin can update requests"
  on public.blood_donation_requests
  for update
  to authenticated
  using ((requester_id = (select auth.uid())) or is_admin())
  with check ((requester_id = (select auth.uid())) or is_admin());
