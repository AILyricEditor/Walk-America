import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppHeader,
  Badge,
  Button,
  Card,
  ProgressBar,
  Screen,
  SectionHeading,
  Skeleton,
  StatCard,
} from '../../components';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { useSectionBack } from '../../hooks/useSectionBack';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { formatNumber } from '../analytics/stepHistory';
import { ProfileAvatar } from './ProfileAvatar';
import { expRequiredForLevel } from './progressionApi';
import { useProgression } from './useProgression';

/**
 * Dedicated player level page (`/profile/level`).
 *
 * Everything shown comes from the centralized progression query — total
 * EXP is derived server-side from earned achievements, and the level is
 * the persisted result of the server-side sync. This screen never
 * calculates EXP or levels itself beyond displaying the hook's values.
 */
export function PlayerLevelScreen() {
  const goBack = useSectionBack();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const responsive = useResponsive();
  const { user, profile } = useAuth();
  const progressionQuery = useProgression(user?.id);
  const progression = progressionQuery.data;
  const isLoading = progressionQuery.isLoading && !progression;

  // Refresh on return to the page (e.g. after earning EXP elsewhere) so
  // the server-side sync re-runs; skip the mount focus, which the initial
  // query fetch already covers.
  const refetchRef = useRef(progressionQuery.refetch);
  refetchRef.current = progressionQuery.refetch;
  const hasFocusedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedRef.current) {
        hasFocusedRef.current = true;
        return;
      }
      refetchRef.current().catch(() => {});
    }, []),
  );

  const name =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Walker';

  // The full ladder: Level 1 up to 10 levels above the current level.
  // Reached levels are green, upcoming ones grey; EXP figures come from
  // the centralized progression settings via expRequiredForLevel.
  const levelRows = useMemo(() => {
    if (!progression) {
      return [];
    }
    const lastLevel = progression.currentLevel + 10;

    return Array.from({ length: lastLevel }, (_, index) => {
      const level = index + 1;
      const cumulativeExp = expRequiredForLevel(level, progression.settings);
      const previousCumulativeExp = expRequiredForLevel(
        level - 1,
        progression.settings,
      );
      return {
        level,
        isCurrent: level === progression.currentLevel,
        isReached: level <= progression.currentLevel,
        expToReach: cumulativeExp - previousCumulativeExp,
        totalExp: cumulativeExp,
      };
    });
  }, [progression]);

  const progressPercent = progression
    ? Math.min(100, Math.max(0, Math.round(progression.progressPercent)))
    : 0;
  const nextLevel = progression
    ? Math.max(progression.nextLevel, progression.currentLevel + 1)
    : null;

  let body;
  if (isLoading) {
    body = <LevelSkeleton />;
  } else if (!user) {
    body = (
      <Card style={styles.card}>
        <Text style={textStyles.bodyMuted}>
          Sign in to view your player level and progress.
        </Text>
      </Card>
    );
  } else if (progressionQuery.isError || !progression) {
    body = (
      <Card style={styles.card}>
        <Text style={styles.errorText}>
          {progressionQuery.error?.message ??
            'Could not load your player level.'}
        </Text>
        <Button
          variant="secondary"
          size="sm"
          label="Try again"
          onPress={() => progressionQuery.refetch()}
        />
      </Card>
    );
  } else {
    body = (
      <>
        <Card style={styles.heroCard}>
          <View style={styles.heroRow}>
            <ProfileAvatar
              avatar={profile?.avatar_url}
              name={name}
              size={responsive.isCompact ? 72 : 88}
            />
            <View style={styles.heroText}>
              <Text style={styles.overline}>Current level</Text>
              <Text style={styles.levelNumber}>
                Level {progression.currentLevel}
              </Text>
              <View style={styles.expRow}>
                <Ionicons
                  name="flash"
                  size={15}
                  color={colors.primaryHighlight}
                />
                <AnimatedNumber
                  value={progression.totalExp}
                  format={formatNumber}
                  fromZeroOnMount
                  style={styles.expTotal}
                />
                <Text style={styles.expLabel}>total EXP</Text>
              </View>
            </View>
          </View>

          <View style={styles.progressBlock}>
            <ProgressBar
              value={progressPercent / 100}
              height={10}
              animate
              accessibilityLabel={`Progress to level ${nextLevel}: ${progressPercent}%`}
            />
            <View style={styles.progressLabels}>
              <Text style={textStyles.caption}>
                Level {progression.currentLevel}
              </Text>
              <Text style={textStyles.caption}>
                {progression.expIntoCurrentLevel} /{' '}
                {progression.expForCurrentLevel} EXP
              </Text>
              <Text style={textStyles.caption}>Level {nextLevel}</Text>
            </View>
            <Text style={textStyles.caption}>
              {formatNumber(progression.expRemaining)} EXP remaining to reach
              Level {nextLevel} ({formatNumber(progression.expRequiredForNextLevel)}{' '}
              total EXP)
            </Text>
          </View>
        </Card>

        <View style={styles.statGrid}>
          <StatCard
            icon="flash"
            label="Total EXP"
            value={formatNumber(progression.totalExp)}
            accent="highlight"
          />
          <StatCard
            icon="flag-outline"
            label={`To Level ${nextLevel}`}
            value={`${formatNumber(progression.expRemaining)} EXP`}
          />
          <StatCard
            icon="stats-chart-outline"
            label="Progress"
            value={`${progressPercent}%`}
            accent="highlight"
          />
        </View>

        <View style={styles.section}>
          <SectionHeading title="Level progress" />
          <Card style={styles.historyCard}>
            {levelRows.map((row, index) => {
              const isLast = index === levelRows.length - 1;
              return (
                <View key={row.level} style={styles.historyRow}>
                  {/* Vertical steps rail, styled like the onboarding
                      ProgressSteps: numbered node with a connector line
                      running down to the next level. */}
                  <View style={styles.historyRail}>
                    <HistoryNode row={row} />
                    {!isLast ? (
                      <View
                        style={[
                          styles.historyLine,
                          {
                            backgroundColor:
                              levelRows[index + 1].isReached
                                ? colors.primary
                                : colors.border,
                          },
                        ]}
                      />
                    ) : null}
                  </View>

                  <View style={styles.historyText}>
                    <Text
                      style={[
                        styles.historyTitle,
                        !row.isReached && { color: colors.textMuted },
                      ]}
                    >
                      Level {row.level}
                    </Text>
                    <Text style={textStyles.caption}>
                      {row.level === 1
                        ? 'Starting level'
                        : `${formatNumber(row.expToReach)} EXP · ${formatNumber(row.totalExp)} total`}
                    </Text>
                  </View>

                  {row.isCurrent ? (
                    <Badge
                      label="Current"
                      tone="primary"
                      style={styles.currentBadge}
                    />
                  ) : null}
                </View>
              );
            })}
          </Card>
        </View>
      </>
    );
  }

  return (
    <Screen scrollable header={<AppHeader onBack={goBack} />}>
      <View style={styles.content}>{body}</View>
    </Screen>
  );
}

/**
 * One numbered step node on the progress rail. The current level's node
 * carries a soft pulse: a halo ring repeatedly expands outward and fades
 * (same motion as the level-up dialog), disabled for reduced motion.
 */
function HistoryNode({ row }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!row.isCurrent || reduceMotion) {
      return undefined;
    }
    const animation = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [row.isCurrent, reduceMotion, pulse]);

  const haloScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.45],
  });
  const haloOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0],
  });

  return (
    <View style={styles.historyNodeWrap}>
      {row.isCurrent ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.historyNodeHalo,
            {
              borderColor: colors.primaryHighlight,
              opacity: reduceMotion ? 0.35 : haloOpacity,
              transform: [{ scale: reduceMotion ? 1.18 : haloScale }],
            },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.historyNode,
          {
            backgroundColor: row.isReached
              ? colors.primary
              : colors.surfaceInset,
            borderColor: row.isCurrent
              ? colors.primaryHighlight
              : 'transparent',
          },
        ]}
      >
        <Text
          style={[
            styles.historyNodeText,
            row.isReached
              ? { color: colors.onPrimary }
              : { color: colors.textMuted },
          ]}
        >
          {row.level}
        </Text>
      </View>
    </View>
  );
}

function LevelSkeleton() {
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.skeleton}>
      <Skeleton width="100%" height={190} radius="lg" />
      <View style={styles.statGrid}>
        <Skeleton width="32%" height={92} radius="lg" />
        <Skeleton width="32%" height={92} radius="lg" />
        <Skeleton width="32%" height={92} radius="lg" />
      </View>
      <Skeleton width="100%" height={150} radius="lg" />
    </View>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    content: {
      gap: spacing.lg,
      // Clear separation from the AppHeader above the scroll content.
      paddingTop: spacing.lg,
    },
    card: {
      gap: spacing.md,
      alignItems: 'flex-start',
    },
    errorText: {
      fontSize: fontSizes.sm,
      lineHeight: 20,
      color: colors.error,
    },
    heroCard: {
      gap: spacing.lg,
      padding: spacing.lg,
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    heroText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    overline: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.primaryHighlight,
    },
    levelNumber: {
      fontSize: responsive.font(fontSizes.display),
      lineHeight: responsive.font(fontSizes.display) + 4,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
    },
    expRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    expTotal: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    expLabel: {
      fontSize: fontSizes.sm,
      color: colors.textMuted,
    },
    progressBlock: {
      gap: spacing.sm,
    },
    progressLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
    },
    statGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    section: {
      gap: spacing.md,
    },
    historyCard: {
      paddingVertical: spacing.md,
    },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
    },
    historyRail: {
      width: 34,
      alignItems: 'center',
    },
    historyNodeWrap: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
    historyNodeHalo: {
      position: 'absolute',
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 2,
    },
    historyNode: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    historyNodeText: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.bold,
      includeFontPadding: false,
    },
    historyLine: {
      flex: 1,
      width: 3,
      minHeight: 18,
      marginVertical: 5,
      borderRadius: 2,
    },
    historyText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
      justifyContent: 'center',
      paddingBottom: spacing.md,
    },
    currentBadge: {
      alignSelf: 'center',
    },
    historyTitle: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    skeleton: {
      gap: spacing.lg,
    },
  });
