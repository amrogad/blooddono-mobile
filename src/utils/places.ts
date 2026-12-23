import i18n from '@/i18n';
import cities from '@/data/cities.json';
import governorates from '@/data/governorates.json';
import { GOV_AR, CITY_AR } from '@/data/placesAr';

export function citiesOf(governorate: string) {
  const id = governorates.find((g) => g.name === governorate)?.id;
  return cities.filter((c) => c.governorate_id === id);
}

// Stored place values are English; show the Arabic name when the UI is Arabic.
export function localizeGov(name: string) {
  return i18n.language === 'ar' ? (GOV_AR[name] ?? name) : name;
}

export function localizeCity(name: string) {
  return i18n.language === 'ar' ? (CITY_AR[name] ?? name) : name;
}

export function placeName(city: string | null, governorate: string | null) {
  return [city && localizeCity(city), governorate && localizeGov(governorate)]
    .filter(Boolean)
    .join(i18n.language === 'ar' ? '، ' : ', ');
}
