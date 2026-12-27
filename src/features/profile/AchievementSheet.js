import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '../../components';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { spacing } from '../../theme';
import { formatDayLabel } from '../analytics/stepHistory';

/**
 * Bottom sheet with one achievement's description and the day it was earned.
 * Opened from the badges on the profile screen.
 */
export function AchievementSheet({ achievement, onClose }) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const earnedAt = achievement?.earnedAt;

  return (
    <AppBottomSheet
      open={Boolean(achievement)}
      onClose={onClose}
      title={achievement?.label}
      subtitle={achievement?.detail}
      bottomInset={insets.bottom}
      accessibilityLabel={
        achievement ? `${achievement.label} achievement` : undefined
      }
    >
      {achievement ? (
        <View style={styles.body}>
          <View style={[styles.icon, { backgroundColor: colors.surfaceInset }]}>
            <Ionicons
              name={achievement.icon}
              size={30}
              color={
                achievement.accent === 'highlight'
                  ? colors.primaryHighlight
                  : colors.primary
              }
            />
          </View>

          <Text style={textStyles.body}>{achievement.description}</Text>

          <View style={styles.dateRow}>
            <Ionicons
              name="calendar-outline"
              size={15}
              color={colors.textMuted}
            />
            <Text style={textStyles.caption}>
              {earnedAt
                ? `Earned ${formatDayLabel(earnedAt)}`
                : 'Date earned not recorded'}
            </Text>
          </View>
        </View>
      ) : null}
    </AppBottomSheet>
  );
}

const createStyles = () =>
  StyleSheet.create({
    body: {
      gap: spacing.md,
      paddingBottom: spacing.sm,
    },
    icon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
  });
