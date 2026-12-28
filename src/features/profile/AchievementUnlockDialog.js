import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { AppDialog } from '../../components/AppDialog';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { achievementImageUrl } from '../admin-import/achievementsApi';

/**
 * Rewarding "Achievement Unlocked" popup for one newly earned achievement.
 *
 * Shows the real artwork from the `achievement-artwork` storage bucket (via
 * the achievement's `image_path`), its name/description, and the EXP reward
 * taken straight from the achievement definition. When several achievements
 * unlock together they are presented one at a time by the provider; this
 * dialog only ever renders the head of that queue.
 */
export function AchievementUnlockDialog({ achievement, position, total, error, onDismiss }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const [imageFailed, setImageFailed] = useState(false);

  const open = Boolean(achievement);
  const imageUrl = achievementImageUrl(achievement?.imagePath);
  const showArtwork = Boolean(imageUrl) && !imageFailed;

  return (
    <AppDialog
      open={open}
      // No onOpenChange dismissal: the dialog is not dismissible, so the
      // Continue button (whose promise resolves only after seen_at is
      // persisted) is the single dismissal path. Reacting to onOpenChange
      // too would dismiss the next queued achievement sight-unseen.
      tone="success"
      error={error || undefined}
      icon={false}
      dismissible={false}
      title="Achievement Unlocked!"
      description={achievement?.name || undefined}
      actions={[
        {
          label: 'Continue',
          role: 'primary',
          onPress: () => onDismiss(),
        },
      ]}
    >
      {achievement ? (
        <View style={styles.body}>
          {showArtwork ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.artwork}
              resizeMode="cover"
              accessibilityLabel={achievement.name}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View style={styles.artworkFallback}>
              <Ionicons name="trophy" size={44} color={colors.primaryHighlight} />
            </View>
          )}

          {achievement.description ? (
            <Text style={styles.description}>{achievement.description}</Text>
          ) : null}

          <View style={styles.expPill}>
            <Ionicons name="flash" size={15} color={colors.primaryHighlight} />
            <Text style={styles.expText}>+{achievement.expReward} EXP</Text>
          </View>

          {total > 1 ? (
            <Text style={styles.queueLabel}>
              {position} of {total}
            </Text>
          ) : null}
        </View>
      ) : null}
    </AppDialog>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    body: {
      alignItems: 'center',
      gap: spacing.md,
      paddingBottom: spacing.xs,
    },
    artwork: {
      width: 148,
      height: 148,
      borderRadius: radii.xl,
      backgroundColor: colors.surfaceInset,
    },
    artworkFallback: {
      width: 148,
      height: 148,
      borderRadius: radii.xl,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    description: {
      fontSize: 15,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: 'center',
    },
    expPill: {
      flexDirection: 'row',
      alignItems: 'center',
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
    queueLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.medium,
      color: colors.textMuted,
    },
  });
