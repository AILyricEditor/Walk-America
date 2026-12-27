import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';
import { Button } from './Button';

/** Friendly empty / unavailable state with an optional action. */
export function EmptyState({
  icon = 'trail-sign-outline',
  title,
  message,
  actionLabel,
  onAction,
  style,
}) {
  const { theme } = useTheme();
  const { colors, surfaces, textStyles } = theme;

  return (
    <View style={[surfaces.card, styles.container, style]}>
      <View style={styles.headerRow}>
        <View
          style={[styles.iconBadge, { backgroundColor: colors.surfaceInset }]}
        >
          <Ionicons name={icon} size={20} color={colors.textMuted} />
        </View>
        <Text style={[textStyles.subheading, styles.title]}>{title}</Text>
      </View>
      {message ? <Text style={textStyles.bodyMuted}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <Button
          variant="secondary"
          size="sm"
          label={actionLabel}
          onPress={onAction}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  title: {
    flexShrink: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: {
    marginTop: spacing.xs,
  },
});
