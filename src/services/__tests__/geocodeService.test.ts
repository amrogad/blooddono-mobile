import { geocodeHospital } from '@/services/geocodeService';

const HOSPITAL = {
  hospital_name: 'Kasr Al Ainy',
  recipient_city: 'Maadi',
  recipient_governorate: 'Cairo',
};

const okJson = (body: unknown) => ({ ok: true, json: async () => body });
const queryOf = (call: number) =>
  new URL(fetchMock.mock.calls[call][0]).searchParams.get('q');

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('geocodeHospital', () => {
  test('returns coordinates from the first query that hits', async () => {
    fetchMock.mockResolvedValue(okJson([{ lat: '30.1', lon: '31.2' }]));

    await expect(geocodeHospital(HOSPITAL)).resolves.toEqual({
      latitude: 30.1,
      longitude: 31.2,
      exact: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(queryOf(0)).toBe('Kasr Al Ainy, Maadi, Cairo');
  });

  test('drops the city when the first query finds nothing', async () => {
    fetchMock
      .mockResolvedValueOnce(okJson([]))
      .mockResolvedValueOnce(okJson([{ lat: '29.9', lon: '31.0' }]));

    await expect(geocodeHospital(HOSPITAL)).resolves.toEqual({
      latitude: 29.9,
      longitude: 31.0,
      exact: true,
    });
    expect(queryOf(1)).toBe('Kasr Al Ainy, Cairo');
  });

  test('falls back to the city and says it is not the hospital', async () => {
    fetchMock
      .mockResolvedValueOnce(okJson([]))
      .mockResolvedValueOnce(okJson([]))
      .mockResolvedValueOnce(okJson([{ lat: '30.06', lon: '31.34' }]));

    await expect(geocodeHospital(HOSPITAL)).resolves.toEqual({
      latitude: 30.06,
      longitude: 31.34,
      exact: false,
    });
    expect(queryOf(2)).toBe('Maadi, Cairo');
  });

  test('returns null when nothing matches', async () => {
    fetchMock.mockResolvedValue(okJson([]));
    await expect(geocodeHospital(HOSPITAL)).resolves.toBeNull();
  });

  test('throws when the geocoder responds with an error status', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 429 });
    await expect(geocodeHospital(HOSPITAL)).rejects.toThrow('Geocode failed (429)');
  });
});
