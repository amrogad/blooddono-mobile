import type { RequestFields } from '@/services/donationService';

export type GeocodeResult = { latitude: number; longitude: number; exact: boolean };

const search = async (q: string) => {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'blooddono-mobile/1.0' } });
  if (!res.ok) throw new Error(`Geocode failed (${res.status})`);
  const [hit] = (await res.json()) as { lat: string; lon: string }[];
  return hit && { latitude: parseFloat(hit.lat), longitude: parseFloat(hit.lon) };
};

// Many hospitals are missing from OpenStreetMap, so the last try is the city.
// exact is false then, and the screen says so.
export const geocodeHospital = async ({
  hospital_name: hospital,
  recipient_city: city,
  recipient_governorate: governorate,
}: Pick<
  RequestFields,
  'hospital_name' | 'recipient_city' | 'recipient_governorate'
>): Promise<GeocodeResult | null> => {
  const attempts = [
    { q: `${hospital}, ${city}, ${governorate}`, exact: true },
    { q: `${hospital}, ${governorate}`, exact: true },
    { q: `${city}, ${governorate}`, exact: false },
  ];

  for (const { q, exact } of attempts) {
    const hit = await search(q);
    if (hit) return { ...hit, exact };
  }
  return null;
};
