import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  ProgressBar,
  Screen,
  SectionHeading,
  Skeleton,
  StatCard,
} from '../../components';
import { useSectionBack } from '../../hooks/useSectionBack';
import { formatDate } from '../../lib/dateFormat';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { formatNumber } from '../analytics/stepHistory';
import { ProfileAvatar } from './ProfileAvatar';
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

  const history = useMemo(() => {
    if (!progression) {
      return [];
    }
    // Newest first, one row per level (the table enforces uniqueness; this
    // also dedupes defensively so the list never repeats a level).
    const byLevel = new Map();
    for (const entry of progression.levelHistory ?? []) {
      byLevel.set(entry.level, entry);
    }
    return [...byLevel.values()].sort((a, b) => b.level - a.level);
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
          <SectionHeading
            title="Level history"
            description="Levels you've reached, newest first."
          />
          {history.length ? (
            <Card style={styles.historyCard}>
              {history.map((entry, index) => {
                const isCurrent = entry.level === progression.currentLevel;
                return (
                  <View key={entry.id}>
                    {index > 0 ? <Divider style={styles.historyDivider} /> : null}
                    <View style={styles.historyRow}>
                      <View
                        style={[
                          styles.historyTile,
                          {
                            backgroundColor: isCurrent
                              ? colors.primary
                              : colors.surfaceInset,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.historyTileText,
                            isCurrent && { color: colors.onPrimary },
                          ]}
                        >
                          {entry.level}
                        </Text>
                      </View>
                      <View style={styles.historyText}>
                        <Text style={styles.historyTitle}>
                          Level {entry.level}
                        </Text>
                        <Text style={textStyles.caption}>
                          {entry.reachedAt
                            ? `Reached ${formatDate(entry.reachedAt) ?? entry.reachedAt}`
                            : 'Date reached not recorded'}
                        </Text>
                      </View>
                      {isCurrent ? (
                        <Badge label="Current" tone="primary" />
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </Card>
          ) : (
            <Card style={styles.card}>
              <Text style={textStyles.bodyMuted}>
                You haven't levelled up yet. Reach{' '}
                {formatNumber(progression.expRequiredForNextLevel)} total EXP
                to unlock Level {nextLevel} — your level-ups will appear here.
              </Text>
            </Card>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeading title="How EXP works" />
          <Card style={styles.card}>
            <View style={styles.explainerRow}>
              <View
                style={[
                  styles.explainerIcon,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Ionicons
                  name="flash"
                  size={18}
                  color={colors.primaryHighlight}
                />
              </View>
              <Text style={[textStyles.body, styles.explainerText]}>
                Completing achievements awards EXP. Every achievement you earn
                adds its EXP reward to your total and moves you closer to
                your next player level.
              </Text>
            </View>
          </Card>
        </View>
      </>
    );
  }

  return (
    <Screen scrollable header={<AppHeader onBack={goBack} />}>
      <View style={styles.content}>
        <SectionHeading
          title="Player Level"
          description="Your level, EXP progress and level history."
        />
        {body}
      </View>
    </Screen>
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
      paddingVertical: spacing.xs,
    },
    historyDivider: {
      marginLeft: spacing.md + 40 + spacing.md,
    },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
    },
    historyTile: {
      width: 40,
      height: 40,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    historyTileText: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.bold,
      color: colors.primary,
    },
    historyText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    historyTitle: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    explainerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    explainerIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    explainerText: {
      flex: 1,
    },
    skeleton: {
      gap: spacing.lg,
    },
  });
