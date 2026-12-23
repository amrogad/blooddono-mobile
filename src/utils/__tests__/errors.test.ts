import { friendlyError, isEmail } from '@/utils/errors';

describe('isEmail', () => {
  test('accepts a normal address', () => {
    expect(isEmail('donor@blooddono.demo')).toBe(true);
  });

  test('trims surrounding whitespace before checking', () => {
    expect(isEmail('  donor@blooddono.demo  ')).toBe(true);
  });

  test.each(['', 'not-an-email', 'missing@domain', 'a@b', 'a b@c.com'])(
    'rejects %p',
    (value) => {
      expect(isEmail(value)).toBe(false);
    },
  );
});

describe('friendlyError', () => {
  test.each([
    ['Invalid login credentials', 'Email or password is incorrect.'],
    ['Email not confirmed', 'Please confirm your email first.'],
    ['Request rate limit reached', 'Too many attempts, please wait a moment.'],
    ['TypeError: Network request failed', 'Network problem, check your connection.'],
    ['permission denied for table profiles', "You don't have permission to do this."],
    [
      'new row violates row-level security policy for table "funds"',
      "You don't have permission to do this.",
    ],
  ])('maps %p to a friendly message', (raw, friendly) => {
    expect(friendlyError(new Error(raw))).toBe(friendly);
  });

  test('never shows a raw backend message', () => {
    expect(friendlyError(new Error('PGRST204: column not found'))).toBe(
      'Something went wrong. Please try again.',
    );
    expect(friendlyError(undefined)).toBe('Something went wrong. Please try again.');
  });
});
