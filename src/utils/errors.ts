import i18n from '@/i18n';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isEmail = (v: string) => EMAIL_RE.test(v.trim());

const KNOWN: [RegExp, string][] = [
  [/invalid login/i, 'errors.invalidLogin'],
  [/email not confirmed/i, 'errors.emailNotConfirmed'],
  [/rate limit|too many/i, 'errors.rateLimit'],
  [/network|failed to fetch/i, 'errors.network'],
  [/permission denied|row-level security|not authori[sz]ed/i, 'errors.permission'],
];

export const friendlyError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : '';
  return i18n.t(KNOWN.find(([pattern]) => pattern.test(message))?.[1] ?? 'errors.generic');
};
