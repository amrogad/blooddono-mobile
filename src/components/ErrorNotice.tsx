import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fonts, radius, spacing, type, type ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';

export function ErrorNotice({ onRetry }: { onRetry: () => void }) {
  const { styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{t('errors.loadTitle')}</Text>
      <Text style={styles.body}>{t('errors.loadBody')}</Text>
      <Pressable style={styles.button} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.buttonText}>{t('common.retry')}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
    title: { ...type.h3, color: colors.ink },
    body: { ...type.body, color: colors.textMuted, textAlign: 'center' },
    button: {
      marginTop: spacing.md,
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      backgroundColor: colors.primary,
      borderRadius: radius.control,
    },
    buttonText: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 14 },
  });
