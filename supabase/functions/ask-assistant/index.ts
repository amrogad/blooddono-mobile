import { createClient } from 'jsr:@supabase/supabase-js@2';

import {
  type RequestDraft,
  compatibilityReference,
  resolveDonorArgs,
  resolveDraftArgs,
  stripDashes,
  stripDisclaimer,
  stripOpener,
  summarizeDonors,
  toolsFor,
} from './tools.ts';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'openai/gpt-oss-20b';

// The web app calls this from a browser. Any origin may, the sign-in below decides
// what a caller can do.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-eval-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

type ChatMessage = {
  role: string;
  content: string | null;
  tool_calls?: Array<{ id: string; type: string; function: { name: string; arguments: string } }>;
  tool_call_id?: string;
};

// Signed-out visitors are counted by IP address, stored only as a salted hash.
async function clientKey(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const salt = Deno.env.get('ANON_QUOTA_SALT') ?? 'blooddono';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// The model has no clock. Cairo and not UTC, which is still on yesterday for the
// first hours of the night.
function todayInEgypt() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
}

async function callGroq(
  key: string,
  messages: ChatMessage[],
  tools: unknown[] | null,
) {
  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL,
      messages,
      ...(tools ? { tools, tool_choice: 'auto' } : {}),
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  return await res.json();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS });
  }

  // Signed-out callers send the anon key here, so only getUser() tells them apart.
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user } } = await supabase.auth.getUser();

  const groqKey = Deno.env.get('GROQ_API_KEY');
  if (!groqKey) {
    return json({ error: 'GROQ_API_KEY not configured' }, 500);
  }

  const body = await req.json().catch(() => null);
  if (!body?.messages || !Array.isArray(body.messages)) {
    return json({ error: 'messages array required' }, 400);
  }
  const { messages, locale } = body as {
    messages: Array<{ role: string; text: string }>;
    locale?: string;
  };

  // Counted before the model runs, because a failed call costs the same.
  let quota: { allowed: boolean; used: number; daily_limit: number } | null = null;
  let quotaError: { message: string } | null = null;

  // The evals sign in as the demo account, and without this they would use up its
  // daily answers. With the secret unset there is no way around the limit.
  const evalKey = Deno.env.get('EVAL_BYPASS_KEY');
  const meteringExempt = Boolean(evalKey) && req.headers.get('x-eval-key') === evalKey;

  if (meteringExempt) {
    quota = null;
  } else if (user) {
    ({ data: quota, error: quotaError } = await supabase.rpc('bump_assistant_usage').single());
  } else {
    // Only the service role may call the anonymous quota function.
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    ({ data: quota, error: quotaError } = await admin
      .rpc('bump_anon_assistant_usage', { p_client_key: await clientKey(req) })
      .single());
  }

  if (quotaError) {
    return json({ error: quotaError.message }, 500);
  }
  if (quota && !quota.allowed) {
    return json(
      { error: 'daily_limit_reached', used: quota.used, limit: quota.daily_limit },
      429,
    );
  }

  // Read from the session, never from the request body.
  const { data: profile } = user
    ? await supabase
        .from('profiles')
        .select('blood_group, governorate, city, role')
        .eq('id', user.id)
        .single()
    : { data: null };

  const canCreateRequests = !!user;
  const today = todayInEgypt();

  const whoTheyAre = user
    ? `The signed-in user's blood group is ${profile?.blood_group || 'unknown'} and they are in ` +
      `${[profile?.city, profile?.governorate].filter(Boolean).join(', ') || 'Egypt'}. `
    : `The user is not signed in, so you do not know their blood group or city. ` +
      `If a question needs either one, ask for it before calling any tool. ` +
      `You cannot draft or post a blood request for them. If they want to post one, say in one ` +
      `sentence that they need to sign in first, then you can draft it with them. ` +
      `Otherwise do not tell them to sign in unless they ask how to save something. `;

  const systemPrompt =
    `You are a blood donation eligibility assistant for BloodDono, used in Egypt. ` +
    whoTheyAre +
    `Answer questions about donation eligibility, preparation, and aftercare. ` +
    `Use the find_compatible_donors tool for any question about donor availability rather than guessing numbers. ` +
    `Never invent donor counts. When that tool returns, state its "summary" field as written and do not ` +
    `recalculate, round, or re-derive any number in it. Translate the wording if answering in another ` +
    `language, but keep every count exactly as given. Be concise and direct. ` +
    `Use this compatibility reference verbatim and never contradict it: ${compatibilityReference()}. ` +
    `When asked who can donate to a group, list every group in that reference entry, including the Rh-negative ones. ` +
    `Talk like a helpful person, not a chatbot. Greet someone back before anything else when they ` +
    `greet you, and keep small talk to a sentence. Never open with "Sure", "Certainly" or "Of ` +
    `course", and never use an em dash or en dash; write two sentences or use a comma instead. ` +
    (canCreateRequests
      ? ` Today's date is ${today}. When the user wants to post a request for blood, gather the ` +
        `patient's name and blood group, the hospital, its city and street address, the date and ` +
        `time it is needed and a short note, then call draft_donation_request. ` +
        `Ask for the date and time in plain words and convert them yourself. Never mention a ` +
        `format to the user: no YYYY-MM-DD, no HH:MM, no 24-hour clock. That tool only ` +
        `prepares a card for them to confirm; it does not post anything, so never tell the user ` +
        `their request has been created, sent or shared.`
      : ``) +
    (locale === 'ar' ? ` Respond entirely in Modern Standard Arabic.` : ``);

  const chat: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.text,
    })),
  ];

  const toolsUsed: string[] = [];
  let draft: RequestDraft | null = null;

  try {
    let completion = await callGroq(groqKey, chat, toolsFor(canCreateRequests));
    const first = completion.choices?.[0]?.message;
    const toolCalls = first?.tool_calls ?? [];

    if (toolCalls.length) {
      chat.push(first);

      for (const call of toolCalls) {
        toolsUsed.push(call.function.name);
        let result: unknown;

        if (call.function.name === 'find_compatible_donors') {
          const parsed = JSON.parse(call.function.arguments || '{}');
          const resolved = resolveDonorArgs(parsed, profile ?? null);

          if (!resolved.ok) {
            result = {
              error: `Missing ${resolved.missing.join(', ')}. Ask the user for the missing detail.`,
            };
          } else {
            const { data, error } = await supabase.rpc('search_donors', {
              p_blood_group: resolved.bloodGroup,
              p_governorate: resolved.governorate,
              p_city: resolved.city,
            });
            result = error ? { error: error.message } : summarizeDonors(data ?? [], resolved);
          }
        } else if (call.function.name === 'draft_donation_request' && canCreateRequests) {
          const parsed = JSON.parse(call.function.arguments || '{}');
          const resolved = resolveDraftArgs(parsed, profile ?? null, today);

          if (!resolved.ok) {
            result = {
              error:
                `Nothing was drafted. Still needed: ${resolved.missing.join(', ')}. ` +
                `Ask the user for those, and only those.`,
            };
          } else {
            // The validated draft, not the model's own arguments.
            draft = resolved.draft;
            result = { summary: resolved.summary };
          }
        } else {
          result = { error: `Unknown tool ${call.function.name}` };
        }

        chat.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
      }

      // No tools on the second pass, so a request never costs more than two calls. Groq
      // rejects the request if the model still tries one, so it is told not to.
      chat.push({
        role: 'system',
        content:
          'The tool results above are final. Answer the user in prose now and do not call any ' +
          'tool. Do not open with "Sure", "Certainly" or "Of course", and do not use an em dash. ' +
          'If a draft card was prepared, tell the user in one short sentence to look it over and ' +
          'press Confirm. Do not list the details back to them, the card already shows them, and ' +
          'do not say the request has been posted, because it has not.',
      });
      completion = await callGroq(groqKey, chat, null);
    }

    // The model still slips now and then, so the reply is cleaned up too.
    const raw: string = completion.choices?.[0]?.message?.content ?? 'No response received.';
    const lang = locale === 'ar' ? 'ar' : 'en';
    const reply = stripDisclaimer(stripOpener(stripDashes(raw, lang)));

    return json({ reply, toolsUsed, draft });
  } catch (err) {
    // Groq's error names the account, so it stays in the function logs.
    console.error(err);
    return json({ error: 'assistant_unavailable' }, 502);
  }
});
