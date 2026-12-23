import { Component, type ReactNode } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

import { lightColors, spacing, radius, fonts, type } from '@/constants/theme';

type Props = { children: ReactNode };
type State = { error: Error | null };

// Uses no theme, locale or query context, because whatever broke may have been
// one of them. That is why the text is English only.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <View style={styles.screen}>
        <Text style={styles.title}>Something broke</Text>
        <Text style={styles.body}>
          The app hit an error it could not recover from. Trying again usually clears it.
        </Text>
        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={() => this.setState({ error: null })}
          accessibilityRole="button"
          accessibilityLabel="Try again"
        >
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
        {__DEV__ && <Text style={styles.detail}>{error.message}</Text>}
      </View>
    );
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    backgroundColor: lightColors.background,
  },
  title: { fontFamily: fonts.display, fontSize: 22, color: lightColors.ink },
  body: { ...type.body, color: lightColors.textBody, textAlign: 'center' },
  button: {
    marginTop: spacing.md,
    height: 44,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    backgroundColor: lightColors.primary,
  },
  buttonText: { ...type.body, fontFamily: fonts.bold, color: lightColors.onPrimary },
  pressed: { opacity: 0.8 },
  detail: { ...type.small, color: lightColors.textMuted, marginTop: spacing.md, textAlign: 'center' },
});
