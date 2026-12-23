import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps } from 'react-native';

import { fonts, spacing, type ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  const { styles } = useThemedStyles(makeFieldStyles);
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      {children}
    </>
  );
}

export function Input({ multiline, ...props }: TextInputProps) {
  const { colors, styles } = useThemedStyles(makeFieldStyles);
  return (
    <TextInput
      style={[styles.input, multiline && styles.multiline]}
      placeholderTextColor={colors.textMuted}
      multiline={multiline}
      {...props}
    />
  );
}

export function TextField({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <Field label={label}>
      <Input accessibilityLabel={label} {...props} />
    </Field>
  );
}

export const makeFieldStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    label: {
      fontFamily: fonts.semibold,
      fontSize: 12.5,
      color: colors.ink,
      marginTop: spacing.md,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 13,
      paddingHorizontal: 15,
      minHeight: 48,
      justifyContent: 'center',
      fontFamily: fonts.regular,
      fontSize: 15,
      backgroundColor: colors.card,
      color: colors.ink,
    },
    inputText: { fontFamily: fonts.regular, fontSize: 15, color: colors.ink },
    multiline: { height: 96, paddingVertical: 12, textAlignVertical: 'top' },
    picker: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 13,
      overflow: 'hidden',
      backgroundColor: colors.card,
    },
  });
