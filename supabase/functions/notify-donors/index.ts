import { createClient } from 'jsr:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const TEN_MINUTES = 10 * 60 * 1000;

// Called by the app after a request is posted. Sends a push notification to the
// compatible donors in the same governorate.
Deno.serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '');
  const { data: { user } } = await supabase.auth.getUser(jwt);
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const payload = await req.json().catch(() => null);
  const id = payload?.record?.id;
  if (!id) {
    return Response.json({ error: 'request id required' }, { status: 400 });
  }

  // Only the id is taken from the caller. The text donors see comes from the saved
  // request, which has to be the caller's own and just posted.
  const { data: request, error: requestError } = await supabase
    .from('blood_donation_requests')
    .select('id, recipient_name, recipient_governorate, recipient_city, hospital_name, blood_group')
    .eq('id', id)
    .eq('requester_id', user.id)
    .eq('donation_status', 'pending')
    .gte('created_at', new Date(Date.now() - TEN_MINUTES).toISOString())
    .maybeSingle();
  if (requestError) {
    return Response.json({ step: 'request', error: requestError.message }, { status: 500 });
  }
  if (!request) {
    return Response.json({ error: 'request not found' }, { status: 404 });
  }

  const { data: groups, error: groupsError } = await supabase.rpc('compatible_donor_types', {
    recipient: request.blood_group,
  });
  if (groupsError) {
    return Response.json({ step: 'compatible_donor_types', error: groupsError.message }, { status: 500 });
  }

  const { data: donors, error: donorsError } = await supabase
    .from('profiles')
    .select('push_token')
    .in('blood_group', groups ?? [])
    .eq('governorate', request.recipient_governorate)
    .eq('is_searchable', true)
    .not('push_token', 'is', null)
    .neq('id', user.id);
  if (donorsError) {
    return Response.json({ step: 'profiles', error: donorsError.message }, { status: 500 });
  }

  const tokens = (donors ?? []).map((d) => d.push_token).filter(Boolean);

  if (tokens.length > 0) {
    const place = request.hospital_name || request.recipient_city;
    const messages = tokens.map((to) => ({
      to,
      sound: 'default',
      title: `${request.blood_group} needed in ${request.recipient_city}`,
      body: `${request.recipient_name} needs ${request.blood_group} at ${place}. Your blood group is compatible.`,
      data: { requestId: request.id },
    }));
    await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  }

  return Response.json({ sent: tokens.length });
});
