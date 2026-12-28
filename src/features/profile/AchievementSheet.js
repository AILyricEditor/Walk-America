import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '../../components';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { formatDayLabel } from '../analytics/stepHistory';

/**
 * Bottom sheet with one earned achievement's artwork, description, EXP
 * reward and the date it was earned. Opened from the badges on the
 * profile screen.
 */
export function AchievementSheet({ achievement, onClose }) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [imageFailed, setImageFailed] = useState(false);
  const earnedAt = achievement?.earnedAt;
  const showArtwork = Boolean(achievement?.imageUrl) && !imageFailed;

  return (
    <AppBottomSheet
      open={Boolean(achievement)}
      onClose={onClose}
      title={achievement?.name}
      subtitle={
        achievement && achievement.expReward > 0
          ? `+${achievement.expReward} EXP`
          : undefined
      }
      bottomInset={insets.bottom}
      accessibilityLabel={
        achievement ? `${achievement.name} achievement` : undefined
      }
    >
      {achievement ? (
        <View style={styles.body}>
          {showArtwork ? (
            <Image
              source={{ uri: achievement.imageUrl }}
              style={styles.artwork}
              resizeMode="cover"
              accessibilityLabel={achievement.name}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View style={[styles.icon, { backgroundColor: colors.surfaceInset }]}>
              <Ionicons name="trophy-outline" size={30} color={colors.primary} />
            </View>
          )}

          {achievement.description ? (
            <Text style={textStyles.body}>{achievement.description}</Text>
          ) : null}

          {achievement.expReward > 0 ? (
            <View style={styles.expPill}>
              <Ionicons name="flash" size={15} color={colors.primaryHighlight} />
              <Text style={styles.expText}>+{achievement.expReward} EXP</Text>
            </View>
          ) : null}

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

const createStyles = ({ colors }) =>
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
    artwork: {
      width: 96,
      height: 96,
      borderRadius: radii.lg,
      backgroundColor: colors.surfaceInset,
    },
    expPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      borderRadius: radii.pill,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    expText: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.bold,
      color: colors.primaryHighlight,
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
  });
