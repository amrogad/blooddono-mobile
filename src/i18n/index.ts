import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import ar from './ar.json';

export type Locale = 'en' | 'ar';

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
  returnNull: false,
});

// `{{group, iso}}` keeps "O-" in one piece inside an Arabic sentence, where the
// minus would otherwise jump to the other side.
i18n.services.formatter?.add('iso', (value) => `\u2068${value}\u2069`);

export default i18n;
