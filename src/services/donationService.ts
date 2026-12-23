import { supabase } from '@/services/supabase';

export type DonationStatus = 'pending' | 'inprogress' | 'done' | 'canceled';

// Everything a person fills in, by hand or through the assistant.
export type RequestFields = {
  recipient_name: string;
  recipient_governorate: string;
  recipient_city: string;
  hospital_name: string;
  full_address: string;
  blood_group: string;
  donation_date: string;
  donation_time: string;
  request_message: string;
};

export type NewDonationRequest = RequestFields & {
  requester_id: string;
  requester_name: string;
  requester_email: string;
};

export type PendingRequest = { id: string } & Pick<
  RequestFields,
  | 'recipient_name'
  | 'recipient_governorate'
  | 'recipient_city'
  | 'blood_group'
  | 'donation_date'
  | 'donation_time'
>;

export type MyRequest = PendingRequest & {
  donation_status: DonationStatus;
  donor_name: string | null;
  donor_email: string | null;
};

export type RequestDetails = RequestFields & { id: string; donation_status: DonationStatus };

export const getPendingRequests = async (): Promise<PendingRequest[]> => {
  const { data, error } = await supabase.rpc('get_pending_requests');
  if (error) throw new Error(error.message);
  return (data ?? []) as PendingRequest[];
};

export const getMyRequests = async (userId: string): Promise<MyRequest[]> => {
  const { data, error } = await supabase
    .from('blood_donation_requests')
    .select(
      'id, recipient_name, recipient_governorate, recipient_city, blood_group, donation_date, donation_time, donation_status, donor_name, donor_email',
    )
    .eq('requester_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as MyRequest[];
};

export const getRequestDetails = async (id: string): Promise<RequestDetails | null> => {
  const { data, error } = await supabase.rpc('get_request_details', { p_id: id });
  if (error) throw new Error(error.message);
  return (data?.[0] ?? null) as RequestDetails | null;
};

export const acceptRequest = async (id: string) => {
  const { error } = await supabase.rpc('accept_request', { request_id: id });
  if (error) throw new Error(error.message);
};

export const createDonationRequest = async (input: NewDonationRequest) => {
  const { data, error } = await supabase
    .from('blood_donation_requests')
    .insert(input)
    .select()
    .single();
  if (error) throw new Error(error.message);
  // The request is already saved, so a failed notification must not fail it.
  supabase.functions.invoke('notify-donors', { body: { record: data } }).catch(() => {});
  return data;
};

export type RequestUpdate = Partial<RequestFields> & { donation_status?: DonationStatus };

export const updateDonationRequest = async (id: string, updates: RequestUpdate) => {
  const { data, error } = await supabase
    .from('blood_donation_requests')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
};

export const deleteDonationRequest = async (id: string) => {
  const { error } = await supabase.from('blood_donation_requests').delete().eq('id', id);
  if (error) throw new Error(error.message);
};
