import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScrollEdgeShadow, useScrollEdges } from '../../components';
import { useResponsiveThemedStyles, useTheme } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';

const BADGE_WIDTH = 132;

/**
 * Horizontal, scrollable badge rail for the signed-in user's earned
 * achievements (from `user_achievements`, joined to their definitions).
 * Each badge shows the real achievement artwork, name and EXP reward;
 * badges call `onSelect` when tapped, opening the achievement's details.
 * When nothing has been earned yet, an empty state explains that
 * achievements will appear here as the journey progresses.
 */
export function AchievementRail({ achievements = [], onSelect }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const { edges, scrollProps } = useScrollEdges();

  if (!achievements.length) {
    return (
      <View
        style={[
          styles.empty,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceInset }]}>
          <Ionicons name="trophy-outline" size={20} color={colors.textMuted} />
        </View>
        <View style={styles.emptyText}>
          <Text style={textStyles.label}>No achievements yet</Text>
          <Text style={textStyles.caption}>
            Your achievements will appear here as you progress through your
            journey.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
        accessibilityRole="list"
        {...scrollProps}
      >
        {achievements.map(achievement => {
          const badge = [
            styles.badge,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ];
          const detail = achievement.expReward > 0
            ? `+${achievement.expReward} EXP`
            : '';
          const accessibilityLabel = detail
            ? `${achievement.name}. ${detail}`
            : achievement.name;
          const content = (
            <>
              <BadgeArtwork achievement={achievement} />
              <Text style={styles.badgeLabel} numberOfLines={1}>
                {achievement.name}
              </Text>
              {detail ? (
                <Text style={styles.badgeDetail} numberOfLines={1}>
                  {detail}
                </Text>
              ) : null}
            </>
          );

          if (!onSelect) {
            return (
              <View
                key={achievement.achievementId}
                accessible
                accessibilityRole="text"
                accessibilityLabel={accessibilityLabel}
                style={badge}
              >
                {content}
              </View>
            );
          }

          return (
            <Pressable
              key={achievement.achievementId}
              accessibilityRole="button"
              accessibilityLabel={accessibilityLabel}
              accessibilityHint="Shows the achievement details"
              onPress={() => onSelect(achievement)}
              style={({ pressed }) => [badge, pressed && styles.badgePressed]}
            >
              {content}
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollEdgeShadow
        left={edges.left}
        right={edges.right}
        color={colors.background}
      />
    </View>
  );
}

/** Real achievement artwork for a badge, with a trophy tile as fallback. */
function BadgeArtwork({ achievement }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [imageFailed, setImageFailed] = useState(false);
  const showArtwork = Boolean(achievement.imageUrl) && !imageFailed;

  return showArtwork ? (
    <Image
      source={{ uri: achievement.imageUrl }}
      style={styles.badgeArtwork}
      resizeMode="cover"
      accessibilityLabel={achievement.name}
      onError={() => setImageFailed(true)}
    />
  ) : (
    <View style={[styles.badgeIcon, { backgroundColor: colors.surfaceInset }]}>
      <Ionicons name="trophy-outline" size={20} color={colors.primary} />
    </View>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    rail: {
      gap: spacing.sm,
      paddingRight: spacing.md,
    },
    badge: {
      width: responsive.isCompact ? 120 : responsive.isTabletUp ? 156 : BADGE_WIDTH,
      gap: spacing.xs,
      padding: responsive.isCompact ? spacing.sm : spacing.md,
      borderRadius: radii.lg,
      borderWidth: 1,
    },
    badgePressed: {
      opacity: 0.8,
    },
    badgeIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    badgeArtwork: {
      width: 38,
      height: 38,
      borderRadius: radii.sm,
      backgroundColor: colors.surfaceInset,
      marginBottom: spacing.xs,
    },
    badgeLabel: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    badgeDetail: {
      fontSize: fontSizes.xs,
      lineHeight: 16,
      color: colors.textMuted,
    },
    empty: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radii.lg,
      borderWidth: 1,
    },
    emptyIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      flex: 1,
      gap: 2,
    },
  });
