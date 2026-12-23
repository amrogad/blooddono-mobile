import i18n from '@/i18n';
import cities from '@/data/cities.json';
import governorates from '@/data/governorates.json';
import { CITY_AR, GOV_AR } from '@/data/placesAr';
import { citiesOf, placeName } from '@/utils/places';

afterEach(() => i18n.changeLanguage('en'));

test('every governorate and city has an Arabic name', () => {
  expect(governorates.filter((g) => !GOV_AR[g.name])).toEqual([]);
  expect(cities.filter((c) => !CITY_AR[c.name])).toEqual([]);
});

test('shows the stored English place in the language of the app', async () => {
  expect(placeName('Maadi', 'Cairo')).toBe('Maadi, Cairo');
  await i18n.changeLanguage('ar');
  expect(placeName('Maadi', 'Cairo')).toBe('المعادي، القاهرة');
  expect(placeName(null, 'Cairo')).toBe('القاهرة');
});

test('lists the cities of one governorate', () => {
  expect(citiesOf('Cairo').map((c) => c.name)).toContain('Nasr City');
  expect(citiesOf('')).toEqual([]);
});
