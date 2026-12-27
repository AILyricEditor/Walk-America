import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScrollEdgeShadow, useScrollEdges } from '../../components';
import { useResponsiveThemedStyles, useTheme } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';

const BADGE_WIDTH = 132;

/**
 * Horizontal, scrollable badge rail. Renders only milestones that were earned
 * from real data; when none are earned it explains what will unlock one.
 * Badges call `onSelect` when tapped, opening the achievement's details.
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
          <Text style={textStyles.label}>No milestones yet</Text>
          <Text style={textStyles.caption}>
            Your first tracked day unlocks your first achievement.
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
          const content = (
            <>
              <View
                style={[styles.badgeIcon, { backgroundColor: colors.surfaceInset }]}
              >
                <Ionicons
                  name={achievement.icon}
                  size={20}
                  color={
                    achievement.accent === 'highlight'
                      ? colors.primaryHighlight
                      : colors.primary
                  }
                />
              </View>
              <Text style={styles.badgeLabel} numberOfLines={1}>
                {achievement.label}
              </Text>
              <Text style={styles.badgeDetail} numberOfLines={2}>
                {achievement.detail}
              </Text>
            </>
          );

          if (!onSelect) {
            return (
              <View
                key={achievement.id}
                accessible
                accessibilityRole="text"
                accessibilityLabel={`${achievement.label}. ${achievement.detail}`}
                style={badge}
              >
                {content}
              </View>
            );
          }

          return (
            <Pressable
              key={achievement.id}
              accessibilityRole="button"
              accessibilityLabel={`${achievement.label}. ${achievement.detail}`}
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
