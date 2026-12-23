import type { RequestFields } from '@/services/donationService';
import { supabase } from '@/services/supabase';

export type Message = {
  role: 'user' | 'assistant';
  text: string;
  draft?: RequestFields | null;
  // Kept here and not in the card, because a FlatList row can be recycled and
  // would offer to post the same request again.
  postedId?: string;
  closed?: 'dismissed' | 'moved';
  // An error shown in place of a reply. Never sent back to the model.
  failed?: boolean;
};

export const DAILY_LIMIT = 'daily_limit_reached';

export type AssistantReply = {
  reply: string;
  toolsUsed: string[];
  draft: RequestFields | null;
};

export async function askAssistant(
  messages: Message[],
  locale: 'en' | 'ar' = 'en',
): Promise<AssistantReply> {
  const { data, error } = await supabase.functions.invoke('ask-assistant', {
    body: { messages: messages.map(({ role, text }) => ({ role, text })), locale },
  });
  if ((error as { context?: { status?: number } } | null)?.context?.status === 429) {
    throw new Error(DAILY_LIMIT);
  }
  if (error) throw new Error(error.message);
  const reply = data as Partial<AssistantReply>;
  return {
    reply: reply.reply ?? '',
    toolsUsed: reply.toolsUsed ?? [],
    draft: reply.draft ?? null,
  };
}
