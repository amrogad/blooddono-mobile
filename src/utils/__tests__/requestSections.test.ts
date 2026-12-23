import type { PendingRequest } from '@/services/donationService';
import { requestSections } from '@/utils/requestSections';

const NOW = new Date(2026, 6, 9, 12, 0);
const HOME = { governorate: 'Cairo', city: 'Nasr City' };

const request = (id: string, governorate: string, city: string, date: string, time = '20:00') =>
  ({
    id,
    recipient_governorate: governorate,
    recipient_city: city,
    donation_date: date,
    donation_time: time,
  }) as PendingRequest;

const ids = (requests: PendingRequest[], home?: { governorate?: string | null; city?: string | null }) =>
  requestSections(requests, home, NOW).map((s) => [s.key, s.data.map((r) => r.id)]);

describe('requestSections', () => {
  test('groups by when the blood is needed and drops empty sections', () => {
    const requests = [
      request('old', 'Giza', 'Dokki', '2026-07-01'),
      request('later', 'Giza', 'Dokki', '2026-07-25'),
      request('tonight', 'Giza', 'Dokki', '2026-07-09'),
    ];
    expect(ids(requests)).toEqual([
      ['today', ['tonight']],
      ['later', ['later']],
      ['past', ['old']],
    ]);
  });

  test('puts the same city first, then the same governorate, then the rest', () => {
    const requests = [
      request('dokki', 'Giza', 'Dokki', '2026-07-09', '13:00'),
      request('maadi', 'Cairo', 'Maadi', '2026-07-09', '14:00'),
      request('nasr', 'Cairo', 'Nasr City', '2026-07-09', '15:00'),
    ];
    expect(ids(requests, HOME)).toEqual([['today', ['nasr', 'maadi', 'dokki']]]);
  });

  test('sorts equally close requests by time', () => {
    const requests = [
      request('late', 'Cairo', 'Nasr City', '2026-07-09', '22:00'),
      request('soon', 'Cairo', 'Nasr City', '2026-07-09', '13:00'),
    ];
    expect(ids(requests, HOME)).toEqual([['today', ['soon', 'late']]]);
  });

  test('sorts by time alone when the donor has no area set', () => {
    const requests = [
      request('maadi', 'Cairo', 'Maadi', '2026-07-09', '18:00'),
      request('dokki', 'Giza', 'Dokki', '2026-07-09', '13:00'),
    ];
    expect(ids(requests, { governorate: null, city: null })).toEqual([['today', ['dokki', 'maadi']]]);
  });
});
