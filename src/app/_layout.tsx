import { DefaultTheme, ThemeProvider as NavThemeProvider, Stack } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useFonts,
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Cairo_400Regular,
  Cairo_500Medium,
  Cairo_600SemiBold,
  Cairo_700Bold,
  Cairo_800ExtraBold,
} from '@expo-google-fonts/cairo';
import { useTranslation } from 'react-i18next';

import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { ThemeProvider, useTheme } from '@/providers/ThemeProvider';
import { LocaleProvider } from '@/providers/LocaleProvider';
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { fonts, lightColors } from '@/constants/theme';

const queryClient = new QueryClient();

function RootNavigator() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  usePushNotifications(session?.user.id);

  const navTheme = {
    ...DefaultTheme,
    dark: scheme === 'dark',
    colors: {
      ...DefaultTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.ink,
      border: colors.border,
      notification: colors.primary,
    },
  };

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <KeyboardAvoidingView
        // Left on, it keeps a gap at the bottom after the keyboard closes on Android.
        enabled={keyboardOpen}
        behavior="padding"
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <Stack
          screenOptions={{
            headerShown: false,
            headerStyle: { backgroundColor: colors.background },
            headerTitleStyle: { fontFamily: fonts.semibold, color: colors.ink },
            headerTintColor: colors.ink,
            contentStyle: { backgroundColor: colors.background, paddingBottom: insets.bottom },
          }}
        >
          <Stack.Protected guard={!!session}>
            <Stack.Screen name="(tabs)" options={{ contentStyle: { backgroundColor: colors.background } }} />
            <Stack.Screen name="request/[id]" options={{ headerShown: true, title: t('nav.request') }} />
            <Stack.Screen name="map" options={{ headerShown: true, title: t('nav.map') }} />
            <Stack.Screen name="my-requests" options={{ headerShown: true, title: t('nav.myRequests') }} />
            <Stack.Screen name="edit-request/[id]" options={{ headerShown: true, title: t('nav.editRequest') }} />
            <Stack.Screen name="profile-edit" options={{ headerShown: true, title: t('nav.editProfile') }} />
            <Stack.Screen name="funds/index" />
            <Stack.Screen name="funds/payment" options={{ headerShown: true, title: t('nav.donate') }} />
          </Stack.Protected>
          <Stack.Protected guard={!session}>
            <Stack.Screen name="(auth)/login" />
          </Stack.Protected>
        </Stack>
      </KeyboardAvoidingView>
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsReady] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    Cairo_400Regular,
    Cairo_500Medium,
    Cairo_600SemiBold,
    Cairo_700Bold,
    Cairo_800ExtraBold,
  });

  if (!fontsReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: lightColors.background }}>
        <ActivityIndicator color={lightColors.primary} />
      </View>
    );
  }

  // Outside every provider, so it still renders when a provider is what threw.
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LocaleProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <RootNavigator />
            </AuthProvider>
          </QueryClientProvider>
        </LocaleProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
