import { I18nManager } from 'react-native';

export const lightColors = {
  // primary is for fills; primaryText is the same crimson, readable as text.
  primary: '#C21E3F',
  primaryText: '#C21E3F',
  crimsonTint: '#FBEDF0',

  ink: '#211D1E',
  card: '#ffffff',
  textBody: '#57504E',
  textMuted: '#6F6669',
  background: '#FAF7F3',
  surface: '#F5F1EC',
  border: 'rgba(33,20,22,0.09)',
  borderStrong: 'rgba(33,20,22,0.14)',

  onPrimary: '#ffffff',
  onInk: '#FFF8F4',

  success: '#1B7253',
  successTint: '#E8F4EE',
  warning: '#8F5A08',
  warningTint: '#FBF1DD',
  info: '#2456D6',
  infoTint: '#E9EFFC',
  error: '#C21E3F',
};

export type ThemeColors = typeof lightColors;

export const darkColors: ThemeColors = {
  primary: '#DB304B',
  primaryText: '#F26B83',
  crimsonTint: '#3A2028',

  ink: '#F4EEE9',
  card: '#211B1D',
  textBody: '#C4BAB6',
  textMuted: '#9A8E8A',
  background: '#161113',
  surface: '#2A2325',
  border: 'rgba(255,248,244,0.10)',
  borderStrong: 'rgba(255,248,244,0.20)',

  onPrimary: '#ffffff',
  onInk: '#171214',

  success: '#57C79B',
  successTint: '#16362B',
  warning: '#E0A94A',
  warningTint: '#372C14',
  info: '#7AA0F5',
  infoTint: '#1E2C4C',
  error: '#F26B83',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 6,
  md: 12,
  control: 11,
  card: 16,
  lg: 18,
  xl: 24,
  pill: 999,
};

// isRTL is set before the JS starts and a language change reloads the app, so
// this is read once per session.
export const fonts = I18nManager.isRTL
  ? {
      regular: 'Cairo_400Regular',
      medium: 'Cairo_500Medium',
      semibold: 'Cairo_600SemiBold',
      bold: 'Cairo_700Bold',
      extrabold: 'Cairo_800ExtraBold',
      display: 'Cairo_700Bold',
      displayBold: 'Cairo_800ExtraBold',
    }
  : {
      regular: 'InstrumentSans_400Regular',
      medium: 'InstrumentSans_500Medium',
      semibold: 'InstrumentSans_600SemiBold',
      bold: 'InstrumentSans_700Bold',
      extrabold: 'InstrumentSans_700Bold',
      display: 'BricolageGrotesque_600SemiBold',
      displayBold: 'BricolageGrotesque_700Bold',
    };

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  floating: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 8,
  },
};

export const type = {
  display: { fontFamily: fonts.displayBold, fontSize: 30, letterSpacing: -0.6 },
  h1: { fontFamily: fonts.display, fontSize: 25, letterSpacing: -0.5 },
  h2: { fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.4 },
  h3: { fontFamily: fonts.semibold, fontSize: 18 },
  title: { fontFamily: fonts.semibold, fontSize: 16 },
  body: { fontFamily: fonts.regular, fontSize: 15 },
  bodyBold: { fontFamily: fonts.semibold, fontSize: 15 },
  small: { fontFamily: fonts.regular, fontSize: 13 },
  label: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 1 },
};
