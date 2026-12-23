import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { I18nManager } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';

import i18n, { type Locale } from '@/i18n';

type LocaleContextValue = {
  locale: Locale;
  setLocale: (l: Locale) => Promise<void>;
};

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);
const STORAGE_KEY = 'app-locale';

// The layout direction only changes when the app starts, so a new direction
// means a reload. Resolves to true when one is on its way.
async function applyDirection(locale: Locale) {
  const rtl = locale === 'ar';
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  await reloadAppAsync();
  return true;
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale | null>(null);

  useEffect(() => {
    (async () => {
      const saved: Locale = (await AsyncStorage.getItem(STORAGE_KEY)) === 'ar' ? 'ar' : 'en';
      if (await applyDirection(saved)) return;
      await i18n.changeLanguage(saved);
      setLocaleState(saved);
    })();
  }, []);

  const setLocale = async (next: Locale) => {
    await AsyncStorage.setItem(STORAGE_KEY, next);
    await applyDirection(next);
  };

  if (!locale) return null;

  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider');
  return ctx;
}
