import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, ActivityIndicator, Image, I18nManager, Linking } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/providers/AuthProvider';
import { DEMO_ACCOUNT } from '@/constants/demoAccount';
import { spacing, radius, fonts, type } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';
import { isEmail, friendlyError } from '@/utils/errors';
import brandMark from '@/assets/images/brand-mark.png';

const REGISTER_URL = 'https://blooddono-two.vercel.app/register';

export default function Login() {
  const { signIn } = useAuth();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async (account: { email: string; password: string }) => {
    setError(null);
    if (!isEmail(account.email)) return setError(t('auth.invalidEmail'));
    if (account.password.length < 6) return setError(t('auth.shortPassword'));
    setSubmitting(true);
    try {
      await signIn(account.email.trim(), account.password);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.lg }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brandRow}>
        <Image source={brandMark} style={styles.mark} />
        <Text style={styles.wordmark}>BloodDono</Text>
      </View>
      <Text style={styles.title}>{t('auth.welcome')}</Text>

      <Text style={styles.label}>{t('auth.email')}</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel={t('auth.email')}
        placeholder="you@example.com"
        placeholderTextColor={colors.textMuted}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <Text style={styles.label}>{t('auth.password')}</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel={t('auth.password')}
        placeholder="••••••••"
        placeholderTextColor={colors.textMuted}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.9 }, submitting && { opacity: 0.6 }]}
        onPress={() => handleSignIn({ email, password })}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel={t('auth.signIn')}
      >
        {submitting ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={styles.primaryButtonText}>{t('auth.signIn')}</Text>
        )}
      </Pressable>

      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>{t('auth.demoDivider')}</Text>
        <View style={styles.dividerLine} />
      </View>

      <Pressable
        style={({ pressed }) => [styles.roleCard, pressed && { opacity: 0.85 }]}
        onPress={() => handleSignIn(DEMO_ACCOUNT)}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel={t('auth.demoA11y', { label: t('auth.role.user') })}
      >
        <View style={styles.roleIcon}>
          <Feather name="droplet" size={16} color={colors.primaryText} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.roleLabel}>{t('auth.role.user')}</Text>
          <Text style={styles.roleDesc}>{t('auth.demoDesc')}</Text>
        </View>
        <Feather name={I18nManager.isRTL ? 'chevron-left' : 'chevron-right'} size={16} color={colors.textMuted} />
      </Pressable>

      <View style={styles.stayRow}>
        <Feather name="lock" size={12} color={colors.textMuted} />
        <Text style={styles.stayText}>{t('auth.staySignedIn')}</Text>
      </View>

      <Pressable
        style={styles.register}
        onPress={() => Linking.openURL(REGISTER_URL)}
        accessibilityRole="link"
      >
        <Text style={styles.registerText}>{t('auth.register')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 4 },
  mark: { width: 40, height: 40, borderRadius: 12 },
  wordmark: { fontFamily: fonts.display, fontSize: 22, color: colors.ink, letterSpacing: -0.4 },
  title: { fontFamily: fonts.displayBold, fontSize: 30, color: colors.ink, letterSpacing: -0.6, marginTop: spacing.xl },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.ink, marginTop: spacing.lg, marginBottom: 6 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.card,
  },
  error: { color: colors.error, fontFamily: fonts.medium, fontSize: 13, marginTop: spacing.md },
  primaryButton: {
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  primaryButtonText: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 16 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.lg },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 0.8, color: colors.textMuted },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 12,
  },
  roleIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.crimsonTint },
  roleLabel: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
  roleDesc: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
  stayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: spacing.lg },
  register: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: spacing.sm },
  registerText: { ...type.small, fontFamily: fonts.semibold, color: colors.primaryText },
  stayText: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted },
});
