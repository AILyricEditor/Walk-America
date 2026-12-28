import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppHeader,
  Badge,
  Button,
  Card,
  ProgressBar,
  QuickAction,
  Screen,
  SectionHeading,
} from '../../components';
import { HISTORY_STATUS, useStepHistory } from '../../features/analytics/useStepHistory';
import { toast } from '../../components/ui/toast';
import { WALKING_STATUS, useWalkingStats } from '../../features/health/useWalkingStats';
import { openHealthConnectSettings } from '../../features/health';
import {
  DAILY_STEP_GOAL,
  formatMiles,
  stepGoalProgress,
  stepsToMiles,
} from '../../features/health/walkingStats';
import { toLocalDateString } from '../../features/health/validation';
import { CONTINENTAL_US_MILES, summarizeJourney } from '../../features/journey/journey';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';

const STATUS_BADGES = {
  [WALKING_STATUS.CHECKING]: { label: 'Checking', tone: 'neutral' },
  [WALKING_STATUS.UNAVAILABLE]: { label: 'Unavailable', tone: 'neutral' },
  [WALKING_STATUS.PERMISSION_REQUIRED]: { label: 'Not connected', tone: 'warning' },
  [WALKING_STATUS.LOADING]: { label: 'Loading', tone: 'neutral' },
  [WALKING_STATUS.ERROR]: { label: 'Error', tone: 'error' },
  [WALKING_STATUS.READY]: { label: 'Connected', tone: 'success' },
};

function formatNumber(value) {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default function HomeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const today = toLocalDateString();
  const stats = useWalkingStats(today);
  const { refresh } = stats;
  const isReady = stats.status === WALKING_STATUS.READY;

  // Reuse the shared 365-day history for overall journey distance. It shares
  // its React Query cache with the Progress screen and does not poll here.
  const history = useStepHistory(today, {
    enabled: isReady,
    refreshIntervalMs: false,
  });

  // Re-check steps and permission whenever the Home tab becomes active.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const stepCount = stats.steps ?? 0;
  const miles = stepsToMiles(stepCount);
  const goalProgress = stepGoalProgress(stepCount);
  const remainingSteps = Math.max(DAILY_STEP_GOAL - stepCount, 0);
  const journey = useMemo(() => summarizeJourney(history.days), [history.days]);
  const hasJourneyData = journey.trackedDays > 0;

  const statusBadge = stats.simulated
    ? { label: 'Simulated', tone: 'warning' }
    : STATUS_BADGES[stats.status] ?? STATUS_BADGES[WALKING_STATUS.CHECKING];

  const healthDescription =
    stats.simulated
      ? 'Showing the simulated seven-day step history.'
      : stats.status === WALKING_STATUS.READY
      ? 'Reading today’s activity from Health Connect.'
      : stats.status === WALKING_STATUS.PERMISSION_REQUIRED
        ? 'Step permission is needed to show activity.'
        : stats.status === WALKING_STATUS.UNAVAILABLE
          ? stats.message
          : stats.status === WALKING_STATUS.ERROR
            ? 'Could not read steps from Health Connect.'
            : 'Checking Health Connect…';

  let journeyContent;
  if (
    history.status === HISTORY_STATUS.CHECKING ||
    history.status === HISTORY_STATUS.LOADING
  ) {
    journeyContent = (
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={textStyles.bodyMuted}>Loading your journey…</Text>
      </View>
    );
  } else if (hasJourneyData) {
    journeyContent = (
      <>
        <View style={styles.journeyMetric}>
          <AnimatedNumber
            value={journey.miles}
            style={styles.journeyMiles}
            fromZeroOnMount
          />
          <Text style={styles.journeyUnit}>miles walked</Text>
        </View>
        <ProgressBar
          value={journey.progress}
          accessibilityLabel="Journey progress"
          height={8}
          animate
        />
        <View style={styles.journeyMeta}>
          <Text style={textStyles.caption}>
            {Math.round(journey.progress * 100)}% of the coast-to-coast journey
          </Text>
          <Text style={textStyles.caption}>
            {formatNumber(journey.remainingMiles)} mi to go
          </Text>
        </View>
      </>
    );
  } else {
    journeyContent = (
      <Text style={textStyles.bodyMuted}>
        {stats.status === WALKING_STATUS.UNAVAILABLE
          ? 'Health Connect is only available in the Android app, so your journey cannot be measured here yet.'
          : stats.status === WALKING_STATUS.PERMISSION_REQUIRED
            ? 'Connect Health Connect to start measuring how far you have walked.'
            : 'Your journey starts with your first tracked day. Steps you record will appear here.'}
      </Text>
    );
  }

  return (
    <Screen
      scrollable
      contentContainerStyle={styles.dashboard}
      header={<AppHeader />}
    >
      <Card variant="feature" style={styles.hero}>
        <View style={styles.heroHeader}>
          <Text style={textStyles.overline}>Today’s activity</Text>
          <Badge label={statusBadge.label} tone={statusBadge.tone} dot />
        </View>

        {stats.status === WALKING_STATUS.CHECKING ||
        stats.status === WALKING_STATUS.LOADING ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={textStyles.bodyMuted}>
              {stats.status === WALKING_STATUS.CHECKING
                ? 'Checking Health Connect…'
                : 'Loading your steps…'}
            </Text>
          </View>
        ) : null}

        {stats.status === WALKING_STATUS.UNAVAILABLE ? (
          <Text style={textStyles.bodyMuted}>{stats.message}</Text>
        ) : null}

        {stats.status === WALKING_STATUS.PERMISSION_REQUIRED ? (
          <>
            <Text style={textStyles.bodyMuted}>
              Connect Health Connect to read your steps and see your real walking
              activity.
            </Text>
            <Button
              label={stats.connecting ? 'Connecting…' : 'Connect Health Connect'}
              icon="link-outline"
              loading={stats.connecting}
              onPress={() => stats.requestPermission()}
              style={styles.heroAction}
            />
            <Button
              variant="secondary"
              label="Open Health Connect settings"
              icon="settings-outline"
              onPress={() =>
                openHealthConnectSettings().catch((e) =>
                  toast.error('Could not open Health Connect settings', {
                    description: e?.message ?? 'Try opening Health Connect manually.',
                  }),
                )
              }
              style={styles.heroAction}
            />
            {stats.connectError ? (
              <Text style={styles.errorText}>{stats.connectError}</Text>
            ) : null}
          </>
        ) : null}

        {stats.status === WALKING_STATUS.ERROR ? (
          <>
            <Text style={textStyles.bodyMuted}>{stats.message}</Text>
            <Button
              variant="secondary"
              label="Try again"
              icon="refresh"
              onPress={refresh}
              style={styles.heroAction}
            />
          </>
        ) : null}

        {isReady ? (
          <>
            <View style={styles.stepsBlock}>
              <AnimatedNumber
                value={stepCount}
                style={styles.stepsValue}
                fromZeroOnMount
              />
              <Text style={styles.stepsGoal}>
                of {formatNumber(DAILY_STEP_GOAL)} steps
              </Text>
            </View>

            <ProgressBar
              value={goalProgress}
              accessibilityLabel="Daily step goal"
              height={10}
              animate
            />

            <View style={styles.goalRow}>
              <Text style={styles.goalPercent}>
                {Math.round(goalProgress * 100)}% of daily goal
              </Text>
              <Text style={textStyles.caption}>
                {formatNumber(remainingSteps)} steps left
              </Text>
            </View>

            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{formatMiles(miles)}</Text>
                <Text style={textStyles.caption}>Distance</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>
                  {stats.weekTotal === null ? '--' : formatNumber(stats.weekTotal)}
                </Text>
                <Text style={textStyles.caption}>This week</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>
                  {stats.streak === null ? '--' : stats.streak}
                </Text>
                <Text style={textStyles.caption}>Day streak</Text>
              </View>
            </View>
          </>
        ) : null}
      </Card>

      <View style={styles.section}>
        <SectionHeading
          title="Your journey"
          description={`A coast-to-coast walk across America is roughly ${formatNumber(CONTINENTAL_US_MILES)} miles.`}
        />
        <Card
          variant="interactive"
          onPress={() => router.navigate('/progress')}
          style={styles.journeyCard}
        >
          {journeyContent}
          <View style={styles.journeyLink}>
            <Ionicons name="trail-sign-outline" size={16} color={colors.primary} />
            <Text style={styles.journeyLinkText}>View journey details</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Quick actions" />
        <Button
          variant="secondary"
          label="Show toast"
          icon="notifications-outline"
          onPress={() => toast('Hello from Home', { description: 'Toast is working.' })}
          style={styles.heroAction}
        />
        <View style={styles.actionGrid}>
          <QuickAction
            icon="trail-sign-outline"
            label="Plan a route"
            onPress={() => router.navigate('/route-creation')}
          />
          <QuickAction
            icon="bookmark-outline"
            label="Saved routes"
            onPress={() => router.navigate('/saved-routes')}
          />
          <QuickAction
            icon="map-outline"
            label="Open map"
            onPress={() => router.navigate('/map')}
          />
          <QuickAction
            icon="stats-chart-outline"
            label="View progress"
            onPress={() => router.navigate('/progress')}
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Health Connect" />
        <Card style={styles.healthCard}>
          <View style={styles.healthRow}>
            <View style={styles.healthTitle}>
              <View style={styles.iconBadge}>
                <Ionicons name="heart-outline" size={18} color={colors.primary} />
              </View>
              <View style={styles.healthText}>
                <Text style={textStyles.subheading}>Health Connect</Text>
                <Text style={textStyles.caption} numberOfLines={3}>
                  {healthDescription}
                </Text>
              </View>
            </View>
            <Badge label={statusBadge.label} tone={statusBadge.tone} dot />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    dashboard: {
      paddingBottom: spacing.xxl,
    },
    hero: {
      marginTop: responsive.isCompact ? spacing.lg : spacing.xl,
      gap: spacing.sm,
    },
    heroHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    heroAction: {
      alignSelf: 'flex-start',
      marginTop: spacing.xs,
    },
    loadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    stepsBlock: {
      marginTop: spacing.xs,
    },
    stepsValue: {
      fontSize: responsive.font(fontSizes.display),
      lineHeight: responsive.font(44),
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
    },
    stepsGoal: {
      fontSize: fontSizes.sm,
      color: colors.textMuted,
    },
    goalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    goalPercent: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
      color: colors.primary,
    },
    statRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    stat: {
      flex: 1,
      minWidth: 72,
      gap: 2,
    },
    statValue: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    statDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: 'stretch',
      backgroundColor: colors.divider,
    },
    section: {
      marginTop: responsive.sectionGap,
      gap: spacing.md,
    },
    journeyCard: {
      gap: spacing.sm,
    },
    journeyMetric: {
      flexDirection: 'row',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    journeyMiles: {
      fontSize: responsive.font(fontSizes.display),
      lineHeight: responsive.font(44),
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
    },
    journeyUnit: {
      fontSize: fontSizes.sm,
      color: colors.textMuted,
    },
    journeyMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    journeyLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    journeyLinkText: {
      flex: 1,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
      color: colors.primary,
    },
    actionGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: responsive.cardGap,
    },
    healthCard: {
      gap: spacing.sm,
    },
    healthRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    healthTitle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 1,
      minWidth: 0,
    },
    healthText: {
      flexShrink: 1,
      minWidth: 0,
      gap: 2,
    },
    iconBadge: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    errorText: {
      fontSize: fontSizes.xs,
      color: colors.error,
    },
  });
