import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';

export const signIn = async (email: string, password: string): Promise<Session> => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return data.session;
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
};

export const getSession = async () => {
  const { data } = await supabase.auth.getSession();
  return data.session;
};
