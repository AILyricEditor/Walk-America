import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppHeader,
  Badge,
  Button,
  Card,
  getLevelBadgeDisplaySize,
  getLevelTier,
  Input,
  LevelBadge,
  ProgressBar,
  Screen,
  SectionHeading,
  Skeleton,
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
import { calculateProgression, expRequiredForLevel } from './progressionApi';
import { useProgression } from './useProgression';

// Avatar sizes used around the app with the level badge: header (44/48),
// drawer (44/56), personal info sheet (64), level page (72/88), profile and
// avatar edit (72–96).
const AVATAR_PREVIEW_SIZES = [44, 48, 56, 64, 72, 88, 96];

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

  // The full ladder: Level 1 through Level 60.
  // Reached levels are green, upcoming ones grey; EXP figures come from
  // the centralized progression settings via expRequiredForLevel.
  const levelRows = useMemo(() => {
    if (!progression) {
      return [];
    }
    const lastLevel = 60;

    return Array.from({ length: lastLevel }, (_, index) => {
      const level = index + 1;
      return {
        level,
        isCurrent: level === progression.currentLevel,
        isReached: level <= progression.currentLevel,
        totalExp: expRequiredForLevel(level, progression.settings),
      };
    });
  }, [progression]);

  // Level rows grouped by visual tier (5 levels each, 1–60 = all 12 tiers)
  // so each tier section can carry its vertical tier-name label.
  const tierGroups = useMemo(() => {
    const groups = [];
    levelRows.forEach((row) => {
      const tier = getLevelTier(row.level);
      const last = groups[groups.length - 1];
      if (last && last.tier.index === tier?.index) {
        last.rows.push(row);
      } else if (tier) {
        groups.push({ tier, rows: [row] });
      }
    });
    return groups;
  }, [levelRows]);

  const progressPercent = progression
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            (progression.totalExp /
              Math.max(1, progression.expRequiredForNextLevel)) *
              100,
          ),
        ),
      )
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
                {formatNumber(progression.totalExp)} /{' '}
                {formatNumber(progression.expRequiredForNextLevel)} EXP
              </Text>
              <Text style={textStyles.caption}>Level {nextLevel}</Text>
            </View>
            <Text style={textStyles.caption}>
              {formatNumber(progression.expRemaining)} EXP remaining to reach
              Level {nextLevel}
            </Text>
          </View>
        </Card>

        <ExpSimulator
          avatar={profile?.avatar_url}
          name={name}
          settings={progression.settings}
          totalExp={progression.totalExp}
        />

        <View style={styles.section}>
          <SectionHeading title="Level progress" />
          <Card style={styles.historyCard}>
            {tierGroups.map((group) => (
              <View key={group.tier.name} style={styles.tierGroup}>
                {/* Vertical tier label: rotated 270°, centered between the
                    first and last steps of this tier, in the tier color.
                    The wrapper gives the rotated text a fixed layout box
                    wider than the label column (overflow stays visible),
                    so long names like Ascendant/Amethyst never clip. */}
                <View style={styles.tierLabelCol}>
                  <View style={styles.tierLabelRotate}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.tierLabel,
                        { color: group.tier.color },
                      ]}
                    >
                      {group.tier.name}
                    </Text>
                  </View>
                </View>
                <View style={styles.tierSteps}>
                {group.rows.map((row) => {
              const isLast = row.level === levelRows.length;
              const nextRow = levelRows[row.level];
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
                              nextRow?.isReached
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
                        : `${formatNumber(row.totalExp)} EXP total`}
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
                </View>
              </View>
            ))}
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
/**
 * EXP simulator: type any total EXP to preview the level, tier badge and
 * progress it would give. Works only on local state; the player's real EXP
 * and level are not changed.
 */
function ExpSimulator({ avatar, name, settings, totalExp }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  // `null` means show the player's real total; any string is a draft input.
  const [draft, setDraft] = useState(null);

  const digits = draft ?? String(totalExp);
  const simulatedTotal = digits.length > 0 ? Number(digits) : null;
  const simulated =
    simulatedTotal !== null && Number.isFinite(simulatedTotal)
      ? calculateProgression(simulatedTotal, settings)
      : null;
  const simulatedTier = simulated
    ? getLevelTier(simulated.computedLevel)
    : null;
  const simulatedPercent = simulated
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            (simulated.totalExp /
              Math.max(1, simulated.expRequiredForNextLevel)) *
              100,
          ),
        ),
      )
    : 0;
  const showReset = draft !== null && digits !== String(totalExp);

  return (
    <Card style={styles.simulatorCard}>
      <View style={styles.simulatorHeader}>
        <Text style={styles.overline}>EXP simulator</Text>
        <Text style={textStyles.caption}>
          Enter any total EXP to preview the level, badge and progress. Your
          real progress does not change.
        </Text>
      </View>

      <Input
        label="Total EXP"
        placeholder="Enter total EXP"
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={9}
        value={digits}
        onChangeText={(text) => setDraft(text.replace(/[^0-9]/g, ''))}
      />

      {simulated ? (
        <View style={styles.simulatorResult}>
          <View style={styles.simulatorBadgeRow}>
            <LevelBadge level={simulated.computedLevel} size={44} />
            <View style={styles.simulatorBadgeText}>
              <Text style={styles.simulatorLevel}>
                Level {simulated.computedLevel}
              </Text>
              <Text style={textStyles.caption}>
                {simulatedTier?.name ?? 'Unknown'} tier
              </Text>
            </View>
          </View>

          <View style={styles.progressBlock}>
            <ProgressBar
              value={simulatedPercent / 100}
              height={8}
              accessibilityLabel={`Simulated progress to level ${simulated.nextLevel}: ${simulatedPercent}%`}
            />
            <View style={styles.progressLabels}>
              <Text style={textStyles.caption}>
                Level {simulated.computedLevel}
              </Text>
              <Text style={textStyles.caption}>
                {formatNumber(simulated.totalExp)} /{' '}
                {formatNumber(simulated.expRequiredForNextLevel)} EXP
              </Text>
              <Text style={textStyles.caption}>
                Level {simulated.nextLevel}
              </Text>
            </View>
            <Text style={textStyles.caption}>
              {formatNumber(simulated.expRemaining)} EXP remaining to reach
              Level {simulated.nextLevel}
            </Text>
          </View>

          <View style={styles.avatarPreviewBlock}>
            <Text style={textStyles.caption}>Avatar at app sizes</Text>
            <View style={styles.avatarPreviewRow}>
              {AVATAR_PREVIEW_SIZES.map((avatarSize) => (
                <View key={avatarSize} style={styles.avatarPreviewItem}>
                  <ProfileAvatar
                    avatar={avatar}
                    name={name}
                    size={avatarSize}
                    level={simulated.computedLevel}
                  />
                  <Text style={styles.avatarPreviewLabel}>
                    {avatarSize} px
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : (
        <Text style={textStyles.caption}>
          Enter a total EXP amount to preview a level.
        </Text>
      )}

      {showReset ? (
        <Button
          variant="secondary"
          size="xs"
          icon="refresh-outline"
          label="Reset to my EXP"
          onPress={() => setDraft(null)}
          style={styles.simulatorReset}
        />
      ) : null}
    </Card>
  );
}

function HistoryNode({ row }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  const tier = getLevelTier(row.level);
  const pulseColor = tier?.color ?? colors.primaryHighlight;
  // Each tier's badge draws at its own scale (smaller on lower tiers, larger
  // on star tiers); match the halo to the visible badge so the ring hugs it.
  const badgeDisplaySize = getLevelBadgeDisplaySize(row.level, 34);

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
              width: badgeDisplaySize,
              height: badgeDisplaySize,
              borderRadius: badgeDisplaySize / 2,
              backgroundColor: pulseColor,
              borderColor: pulseColor,
              opacity: reduceMotion ? 0.35 : haloOpacity,
              transform: [{ scale: reduceMotion ? 1.18 : haloScale }],
            },
          ]}
        />
      ) : null}
      <LevelBadge
        level={row.level}
        size={34}
        style={row.isReached ? undefined : styles.historyNodeLocked}
      />
    </View>
  );
}

function LevelSkeleton() {
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.skeleton}>
      <Skeleton width="100%" height={190} radius="lg" />
      <Skeleton width="100%" height={220} radius="lg" />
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
    simulatorCard: {
      gap: spacing.md,
    },
    simulatorHeader: {
      gap: spacing.xs,
    },
    simulatorResult: {
      gap: spacing.md,
    },
    simulatorBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    simulatorBadgeText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    simulatorLevel: {
      fontSize: fontSizes.xl,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    simulatorReset: {
      alignSelf: 'flex-start',
    },
    avatarPreviewBlock: {
      gap: spacing.sm,
    },
    avatarPreviewRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-end',
      gap: spacing.md,
    },
    avatarPreviewItem: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    avatarPreviewLabel: {
      fontSize: fontSizes.xs,
      color: colors.textMuted,
    },
    section: {
      gap: spacing.md,
    },
    historyCard: {
      paddingVertical: spacing.md,
    },
    tierGroup: {
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    tierSteps: {
      flex: 1,
    },
    tierLabelCol: {
      width: 30,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tierLabelRotate: {
      width: 120,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '270deg' }],
    },
    tierLabel: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.bold,
      letterSpacing: 0.5,
      includeFontPadding: false,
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
    historyNodeLocked: {
      opacity: 0.45,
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
