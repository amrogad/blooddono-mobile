import type { RequestFields } from '@/services/donationService';
import { requestError } from '@/utils/validation';

const NOW = new Date(2026, 6, 9, 12, 0);

const valid: RequestFields = {
  recipient_name: 'Mona Salah',
  recipient_governorate: 'Cairo',
  recipient_city: 'Nasr City',
  hospital_name: 'Kasr Al Ainy',
  full_address: '10 El Saray St',
  blood_group: 'O+',
  donation_date: '2026-07-10',
  donation_time: '09:00',
  request_message: 'Two bags needed by Friday',
};

const check = (patch: Partial<RequestFields>) => requestError({ ...valid, ...patch }, NOW);

describe('requestError', () => {
  test('returns null when every field is filled', () => {
    expect(check({})).toBeNull();
  });

  test.each<[keyof RequestFields, string]>([
    ['recipient_name', 'Recipient name is required.'],
    ['hospital_name', 'Hospital name is required.'],
    ['full_address', 'Full address is required.'],
    ['request_message', 'Please add a short message.'],
  ])('rejects a blank %s', (field, expected) => {
    expect(check({ [field]: '   ' })).toBe(expected);
  });

  test.each<[keyof RequestFields, string]>([
    ['recipient_governorate', 'Please pick a governorate.'],
    ['recipient_city', 'Please pick a city.'],
    ['blood_group', 'Please pick a blood group.'],
  ])('rejects an unselected %s', (field, expected) => {
    expect(check({ [field]: '' })).toBe(expected);
  });

  test('reports the first missing field in form order', () => {
    expect(check({ recipient_name: '', recipient_governorate: '' })).toBe(
      'Recipient name is required.',
    );
  });

  test('rejects a time that has already passed', () => {
    expect(check({ donation_date: '2026-07-09', donation_time: '11:59' })).toBe(
      'This time has already passed.',
    );
    expect(check({ donation_date: '2026-07-09', donation_time: '12:30' })).toBeNull();
  });
});
