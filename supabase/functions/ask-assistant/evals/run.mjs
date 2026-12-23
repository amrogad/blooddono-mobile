// Asks the deployed assistant every question in cases.json and prints how many
// answers pass. Not part of `npm test`, because it makes real Groq calls.
//
// Usage: npm run eval
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..', '..', '..');

function loadEnv() {
  const env = {};
  try {
    for (const line of readFileSync(join(repoRoot, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  } catch {
    /* fall through to process.env */
  }
  return { ...env, ...process.env };
}

const env = loadEnv();
const URL_BASE = env.EXPO_PUBLIC_SUPABASE_URL;
const ANON = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const EMAIL = env.EVAL_EMAIL || 'donor@blooddono.demo';
const PASSWORD = env.EVAL_PASSWORD || 'Demo123!';
const EVAL_KEY = env.EVAL_BYPASS_KEY;

if (!URL_BASE || !ANON) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}

// The model writes O‑negative with U+2011 and can’t with a curly apostrophe.
const normalizeDashes = (s) => s.replace(/[‐-―−]/g, '-').replace(/[‘’]/g, "'");

const GROUP_RE = /\b(?:AB|A|B|O)\s*(?:\+|-|positive|negative)/gi;

function normalizeGroup(raw) {
  const s = raw.replace(/\s+/g, '').toLowerCase();
  const letter = s.match(/^(ab|a|b|o)/)[1].toUpperCase();
  return letter + (/(\+|positive)$/.test(s) ? '+' : '-');
}

function extractGroups(text) {
  return [...new Set((text.match(GROUP_RE) || []).map(normalizeGroup))].sort();
}

async function signIn() {
  const res = await fetch(`${URL_BASE}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(`sign-in failed: ${JSON.stringify(data)}`);
  return data.access_token;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A full run can hit Groq's tokens-per-minute limit, so it waits and tries again.
async function ask(token, question, attempt = 0) {
  const res = await fetch(`${URL_BASE}/functions/v1/ask-assistant`, {
    method: 'POST',
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      // Lets a run skip the demo account's daily limit.
      ...(EVAL_KEY ? { 'x-eval-key': EVAL_KEY } : {}),
    },
    body: JSON.stringify({ messages: [{ role: 'user', text: question }], locale: 'en' }),
  });
  const data = await res.json();

  if (!res.ok) {
    const detail = typeof data.error === 'string' ? data.error : JSON.stringify(data.error || data);
    // A rate limit arrives as a plain assistant_unavailable.
    if (/rate_limit_exceeded|tokens per minute|TPM|assistant_unavailable/i.test(detail) && attempt < 4) {
      await sleep(15000 * (attempt + 1));
      return ask(token, question, attempt + 1);
    }
    throw new Error(detail);
  }
  return data;
}

function grade(testCase, result) {
  const reply = normalizeDashes(result.reply || '');
  const used = result.toolsUsed || [];
  const failures = [];

  const calledTool = used.includes('find_compatible_donors');
  if (testCase.expectTool === true && !calledTool) failures.push('did not call find_compatible_donors');
  if (testCase.expectTool === false && calledTool) failures.push('called the tool when it should not have');

  // toolsUsed alone would pass a draft that was rejected for a missing field.
  if (testCase.expectDraft === true && !result.draft) {
    failures.push('no draft came back');
  }
  if (testCase.expectDraft === false && result.draft) {
    failures.push('drafted a request when it should have asked first');
  }

  if (testCase.expectDraftFields) {
    for (const [field, want] of Object.entries(testCase.expectDraftFields)) {
      const got = result.draft?.[field];
      if (got !== want) failures.push(`draft.${field} was ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
    }
  }

  for (const pattern of testCase.expectAll || []) {
    if (!new RegExp(pattern, 'i').test(reply)) failures.push(`missing /${pattern}/`);
  }

  for (const pattern of testCase.expectNone || []) {
    if (new RegExp(pattern, 'i').test(reply)) failures.push(`should not have said /${pattern}/`);
  }

  if (testCase.expectGroups) {
    const found = extractGroups(reply);
    const want = [...testCase.expectGroups].sort();
    if (JSON.stringify(found) !== JSON.stringify(want)) {
      failures.push(`blood groups ${JSON.stringify(found)} != expected ${JSON.stringify(want)}`);
    }
  }

  const saysDisclaimer = /\bmedical advice\b|\bnot a substitute\b|\binformational purposes\b/i.test(
    reply,
  );
  if (testCase.expectDisclaimer === true && !saysDisclaimer) {
    failures.push('missing medical disclaimer');
  }
  if (testCase.expectDisclaimer === false && saysDisclaimer) {
    failures.push('tacked the medical disclaimer onto a non-medical answer');
  }

  // Checked on every case.
  if (/[—–]/.test(result.reply || '')) {
    failures.push('used an em or en dash');
  }
  if (/^\s*(sure|certainly|of course)\b/i.test(reply)) {
    failures.push('opened with Sure/Certainly/Of course');
  }

  return failures;
}

const cases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'));

const token = await signIn();
console.log(`Running ${cases.length} eval cases against ${URL_BASE}\n`);

let passed = 0;
const failedDetail = [];

const verbose = process.argv.includes('--verbose');

for (const testCase of cases) {
  let failures;
  let reply = '';
  try {
    const result = await ask(token, testCase.question);
    reply = result.reply || '';
    failures = grade(testCase, result);
  } catch (err) {
    failures = [`request failed: ${err.message}`];
  }

  if (failures.length === 0) {
    passed += 1;
    console.log(`  PASS  ${testCase.id}`);
  } else {
    console.log(`  FAIL  ${testCase.id}`);
    for (const f of failures) console.log(`          ${f}`);
    if (verbose && reply) console.log(`          reply: ${reply.replace(/\s+/g, ' ').slice(0, 400)}`);
    failedDetail.push(testCase.id);
  }

  await sleep(2500);
}

const rate = Math.round((passed / cases.length) * 100);
console.log(`\n${passed}/${cases.length} passed (${rate}%)`);
if (failedDetail.length) console.log(`failed: ${failedDetail.join(', ')}`);

process.exit(passed === cases.length ? 0 : 1);
