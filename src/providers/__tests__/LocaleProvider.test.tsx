import { I18nManager, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { reloadAppAsync } from 'expo';

import { LocaleProvider, useLocale } from '@/providers/LocaleProvider';

jest.mock('expo', () => ({ reloadAppAsync: jest.fn(() => Promise.resolve()) }));

function Probe() {
  const { locale, setLocale } = useLocale();
  return (
    <>
      <Text>{locale}</Text>
      <Text onPress={() => setLocale('ar')}>Arabic</Text>
      <Text onPress={() => setLocale('en')}>English</Text>
    </>
  );
}

const setDirection = (rtl: boolean) =>
  Object.defineProperty(I18nManager, 'isRTL', { value: rtl, configurable: true });

describe('LocaleProvider', () => {
  const forceRTL = jest.spyOn(I18nManager, 'forceRTL');

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    setDirection(false);
  });

  test('switching to Arabic saves the choice, turns the layout and reloads', async () => {
    render(<LocaleProvider><Probe /></LocaleProvider>);
    await screen.findByText('en');

    await act(async () => fireEvent.press(screen.getByText('Arabic')));

    expect(await AsyncStorage.getItem('app-locale')).toBe('ar');
    expect(forceRTL).toHaveBeenCalledWith(true);
    expect(reloadAppAsync).toHaveBeenCalledTimes(1);
  });

  test('switching back to English turns the layout and reloads too', async () => {
    await AsyncStorage.setItem('app-locale', 'ar');
    setDirection(true);
    render(<LocaleProvider><Probe /></LocaleProvider>);
    await screen.findByText('ar');

    await act(async () => fireEvent.press(screen.getByText('English')));

    expect(forceRTL).toHaveBeenCalledWith(false);
    expect(reloadAppAsync).toHaveBeenCalledTimes(1);
  });

  test('fixes the direction on a phone set to Arabic while the app is in English', async () => {
    setDirection(true);
    render(<LocaleProvider><Probe /></LocaleProvider>);
    await act(async () => {});

    expect(forceRTL).toHaveBeenCalledWith(false);
    expect(reloadAppAsync).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('en')).toBeNull();
  });
});
