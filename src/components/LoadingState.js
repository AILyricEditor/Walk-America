import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';

/** Inline or block loading indicator with a message. */
export function LoadingState({ message = 'Loading…', inline = false, style }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;

  return (
    <View style={[inline ? styles.inline : styles.block, style]}>
      <ActivityIndicator size="small" color={colors.primary} />
      <Text style={textStyles.bodyMuted}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  block: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
});
