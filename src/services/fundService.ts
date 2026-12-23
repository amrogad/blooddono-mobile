import { supabase } from '@/services/supabase';

export type Fund = {
  id: string;
  name: string;
  amount: number;
  paid_at: string;
};

export const getFunds = async (): Promise<Fund[]> => {
  const { data, error } = await supabase
    .from('funds')
    .select('id, name, amount, paid_at')
    .order('paid_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
};

export const createFund = async (fund: {
  user_id: string;
  name: string;
  email: string;
  amount: number;
}) => {
  const { error } = await supabase.from('funds').insert(fund);
  if (error) throw new Error(error.message);
};
