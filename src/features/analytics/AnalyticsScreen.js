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
  EmptyState,
  LoadingState,
  ProgressBar,
  Screen,
  SectionHeading,
} from '../../components';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { Alert } from '../../components/ui/alert';
import { alertPropsForSyncError } from '../../lib/feedback';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { DAILY_STEP_GOAL, stepsToMiles } from '../health/walkingStats';
import { toLocalDateString } from '../health/validation';
import { openHealthConnectSettings } from '../health';
import { StepHeatmap } from './StepHeatmap';
import { HISTORY_STATUS, useStepHistory } from './useStepHistory';
import {
  USE_PLACEHOLDER_STEP_DATA,
  getPlaceholderStepHistory,
} from './analyticsDataSource';
import {
  DAY_STATUS,
  formatDayLabel,
  formatMonthLabel,
  formatNumber,
  getCompletionPercent,
  getDayStatus,
  getStepValue,
  groupDaysByMonth,
  groupDaysByWeek,
  summarizeHistory,
  summarizeMilestones,
} from './stepHistory';

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const BAR_TRACK_HEIGHT = 96;

function formatMiles(miles) {
  return miles >= 100 ? Math.round(miles).toLocaleString() : miles.toFixed(1);
}

function getStatusMeta() {
  return {
    [DAY_STATUS.ACHIEVED]: {
      label: 'Goal met',
      tone: 'success',
    },
    [DAY_STATUS.MISSED]: {
      label: 'Goal missed',
      tone: 'warning',
    },
    [DAY_STATUS.MISSING]: {
      label: 'No data',
      tone: 'neutral',
    },
  };
}

function DayDetail({ day }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const STATUS_META = getStatusMeta();
  const status = getDayStatus(day, DAILY_STEP_GOAL);
  const meta = STATUS_META[status];
  const hasSteps = day.steps !== null && day.steps !== undefined;
  const completion = getCompletionPercent(day, DAILY_STEP_GOAL);

  let note = 'Health Connect has no step data for this day.';

  if (hasSteps) {
    const difference = day.steps - DAILY_STEP_GOAL;
    note =
      difference >= 0
        ? `${completion}% of goal · ${formatNumber(difference)} steps above your goal.`
        : `${completion}% of goal · ${formatNumber(Math.abs(difference))} steps to your goal.`;
  }

  return (
    <View style={styles.detail}>
      <View style={styles.detailHeader}>
        <Text style={styles.detailDate}>{formatDayLabel(day.date)}</Text>
        <Badge label={meta.label} tone={meta.tone} />
      </View>

      <View style={styles.detailStats}>
        <View style={styles.detailStat}>
          <Text style={textStyles.caption}>Actual steps</Text>
          <Text style={styles.detailValue}>
            {hasSteps ? formatNumber(day.steps) : 'No data'}
          </Text>
        </View>
        <View style={styles.detailStat}>
          <Text style={textStyles.caption}>Daily goal</Text>
          <Text style={styles.detailValue}>{formatNumber(DAILY_STEP_GOAL)}</Text>
        </View>
      </View>

      <Text style={textStyles.caption}>{note}</Text>
    </View>
  );
}

/** One animated bar. Height transitions smoothly when the data changes. */
function DailyBar({ ratio, met, hasData, reduceMotion }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const responsive = useResponsive();
  const trackHeight = responsive.isTabletUp ? 120 : BAR_TRACK_HEIGHT;
  const animated = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      animated.setValue(ratio);
      return undefined;
    }

    const animation = Animated.timing(animated, {
      toValue: ratio,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();

    return () => animation.stop();
  }, [ratio, reduceMotion, animated]);

  return (
    <View style={styles.barTrack}>
      <Animated.View
        style={[
          styles.barFill,
          {
            height: animated.interpolate({
              inputRange: [0, 1],
              outputRange: [0, trackHeight],
            }),
            backgroundColor: met ? colors.primary : colors.textMuted,
            opacity: hasData ? 1 : 0,
          },
        ]}
      />
    </View>
  );
}

/** Seven-day bar chart. Green bars are days that met the daily goal. */
function DailyBars({ days }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const reduceMotion = useReduceMotion();
  const max = Math.max(...days.map((day) => getStepValue(day) ?? 0), 1);

  return (
    <View style={styles.bars}>
      {days.map((day) => {
        const steps = getStepValue(day);
        const met = steps !== null && steps >= DAILY_STEP_GOAL;
        const ratio = steps === null ? 0 : steps / max;
        const date = new Date(`${day.date}T00:00:00`);

        return (
          <View key={day.date} style={styles.barColumn}>
            <DailyBar
              ratio={ratio}
              met={met}
              hasData={steps !== null}
              reduceMotion={reduceMotion}
            />
            <Text style={styles.barLabel}>
              {WEEKDAY_INITIALS[date.getDay()]}
            </Text>
          </View>
        );
      })}
      <Text style={[textStyles.caption, styles.barNote]}>
        Green bars met the {formatNumber(DAILY_STEP_GOAL)} step goal.
      </Text>
    </View>
  );
}

function Delta({ current, previous, label }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  if (previous === null || previous === undefined || previous === 0) {
    return <Text style={styles.deltaMuted}>No prior period data</Text>;
  }

  const difference = current - previous;
  const percent = Math.round((difference / previous) * 100);
  const up = difference > 0;
  const flat = difference === 0;

  return (
    <View style={styles.deltaRow}>
      <Ionicons
        name={flat ? 'remove' : up ? 'trending-up' : 'trending-down'}
        size={14}
        color={flat ? colors.textMuted : up ? colors.success : colors.warning}
      />
      <Text
        style={[
          styles.deltaText,
          { color: flat ? colors.textMuted : up ? colors.success : colors.warning },
        ]}
      >
        {up ? '+' : ''}
        {percent}% vs {label}
      </Text>
    </View>
  );
}

function PeriodCard({ label, steps, previousSteps, comparisonLabel, goalDays }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <Card style={styles.periodCard}>
      <Text style={textStyles.caption}>{label}</Text>
      <AnimatedNumber value={steps} format={formatNumber} style={styles.periodValue} />
      <Text style={textStyles.caption}>
        steps · {formatMiles(stepsToMiles(steps))} mi
      </Text>
      <Delta current={steps} previous={previousSteps} label={comparisonLabel} />
      <ProgressBar
        value={Math.min(steps / (DAILY_STEP_GOAL * goalDays), 1)}
        trackColor={colors.surfaceInset}
        height={6}
        animate
      />
    </Card>
  );
}

export function AnalyticsScreen() {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const todayString = toLocalDateString();
  const history = useStepHistory(todayString, {
    enabled: !USE_PLACEHOLDER_STEP_DATA,
  });
  const [selectedDate, setSelectedDate] = useState(todayString);
  const { refresh } = history;

  const days = useMemo(
    () =>
      USE_PLACEHOLDER_STEP_DATA
        ? getPlaceholderStepHistory(todayString)
        : history.days,
    [history.days, todayString],
  );

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const summary = useMemo(
    () => summarizeHistory(days, DAILY_STEP_GOAL, todayString),
    [days, todayString],
  );
  const weeks = useMemo(() => groupDaysByWeek(days), [days]);
  const months = useMemo(() => groupDaysByMonth(days), [days]);
  const milestones = useMemo(
    () => summarizeMilestones(days, DAILY_STEP_GOAL),
    [days],
  );
  const lastSevenDays = useMemo(() => days.slice(-7), [days]);
  const thisWeek = weeks[weeks.length - 1] ?? null;
  const lastWeek = weeks[weeks.length - 2] ?? null;
  const thisMonth = months[months.length - 1] ?? null;
  const lastMonth = months[months.length - 2] ?? null;
  const recentMonths = useMemo(
    () => months.slice(-6).reverse(),
    [months],
  );
  const bestMonthSteps = Math.max(...recentMonths.map((month) => month.steps), 1);

  const selectedDay = useMemo(
    () =>
      days.find((day) => day.date === selectedDate) ?? {
        date: selectedDate,
        steps: null,
      },
    [days, selectedDate],
  );

  const hasHistory = days.length > 0;
  const isBusy = history.isFetching;
  const isReady = history.status === HISTORY_STATUS.READY;
  const isPlaceholder = USE_PLACEHOLDER_STEP_DATA;
  const totalMiles = stepsToMiles(milestones.totalSteps);

  return (
    <Screen
      scrollable
      contentContainerStyle={styles.screen}
      header={
        <AppHeader
          actions={
            <Button
              variant="ghost"
              icon="refresh"
              accessibilityLabel="Refresh step history"
              disabled={isBusy || isPlaceholder}
              loading={isBusy}
              onPress={refresh}
            />
          }
        />
      }
    >

      {history.status === HISTORY_STATUS.CHECKING ? (
        <LoadingState message="Checking Health Connect…" inline style={styles.topGap} />
      ) : null}

      {history.status === HISTORY_STATUS.LOADING && !hasHistory ? (
        <LoadingState message="Loading your step history…" inline style={styles.topGap} />
      ) : null}

      {history.status === HISTORY_STATUS.UNAVAILABLE ? (
        <Alert
          {...alertPropsForSyncError('unavailable')}
          visible={history.status === HISTORY_STATUS.UNAVAILABLE}
          style={styles.topGap}
        />
      ) : null}

      {history.status === HISTORY_STATUS.PERMISSION_REQUIRED ? (
        <Card style={styles.topGap}>
          <View style={styles.stateIcon}>
            <Ionicons name="link-outline" size={20} color={colors.primary} />
          </View>
          <Text style={textStyles.subheading}>Connect Health Connect</Text>
          <Text style={textStyles.bodyMuted}>
            Progress reads your daily step totals from Health Connect. Connect it to
            build your activity history.
          </Text>
          <Button
            label={history.connecting ? 'Connecting…' : 'Connect Health Connect'}
            icon="link-outline"
            loading={history.connecting}
            onPress={history.requestPermission}
            style={styles.stateAction}
          />
          <Button
            variant="secondary"
            label="Open Health Connect settings"
            icon="settings-outline"
            onPress={() => openHealthConnectSettings().catch(() => {})}
            style={styles.stateAction}
          />
          {history.connectError ? (
            <Text style={styles.errorText}>{history.connectError}</Text>
          ) : null}
        </Card>
      ) : null}

      {history.status === HISTORY_STATUS.ERROR && !hasHistory ? (
        <Card style={styles.topGap}>
          <View style={styles.stateIcon}>
            <Ionicons name="alert-circle-outline" size={20} color={colors.error} />
          </View>
          <Text style={textStyles.subheading}>Couldn’t load step history</Text>
          <Text style={textStyles.bodyMuted}>{history.message}</Text>
          <Button
            variant="secondary"
            label="Try again"
            icon="refresh"
            onPress={refresh}
            style={styles.stateAction}
          />
        </Card>
      ) : null}

      {hasHistory ? (
        <>
          <Card variant="feature" style={styles.hero}>
            <View style={styles.heroHeader}>
              <Text style={textStyles.overline}>Last 365 days</Text>
              <Badge
                label={
                  isPlaceholder
                    ? 'Sample data'
                    : history.simulated
                      ? 'Simulated'
                      : summary.trackedDays
                        ? 'Health Connect'
                        : 'No data'
                }
                tone={isPlaceholder || history.simulated ? 'warning' : 'success'}
              />
            </View>

            <AnimatedNumber
              value={
                summary.achievementRate === null
                  ? null
                  : summary.achievementRate * 100
              }
              format={(value) => `${Math.round(value)}%`}
              style={styles.heroPercent}
              fromZeroOnMount
            />
            <Text style={textStyles.bodyMuted}>
              {summary.trackedDays
                ? `${summary.successfulDays} of ${summary.trackedDays} tracked days met your goal`
                : 'No Health Connect step days yet.'}
            </Text>

            <ProgressBar
              value={summary.achievementRate ?? 0}
              accessibilityLabel="Goal achievement rate"
              height={8}
              animate
            />

            <View style={styles.heroStats}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>{summary.successfulDays}</Text>
                <Text style={styles.heroStatLabel}>Goal days</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>
                  {summary.streak === null ? '--' : summary.streak}
                </Text>
                <Text style={styles.heroStatLabel}>Day streak</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>
                  {formatNumber(DAILY_STEP_GOAL)}
                </Text>
                <Text style={styles.heroStatLabel}>Daily goal</Text>
              </View>
            </View>
          </Card>

          <View style={styles.periodRow}>
            <PeriodCard
              label="This week"
              steps={thisWeek?.steps ?? 0}
              previousSteps={lastWeek?.steps ?? null}
              comparisonLabel="last week"
              goalDays={7}
            />
            <PeriodCard
              label="This month"
              steps={thisMonth?.steps ?? 0}
              previousSteps={lastMonth?.steps ?? null}
              comparisonLabel="last month"
              goalDays={30}
            />
          </View>

          <View style={styles.section}>
            <SectionHeading
              title="Daily activity"
              description="Your last seven days."
            />
            <Card>
              {lastSevenDays.length ? (
                <DailyBars days={lastSevenDays} />
              ) : (
                <Text style={textStyles.bodyMuted}>No days to show yet.</Text>
              )}
            </Card>
          </View>

          <View style={styles.section}>
            <SectionHeading
              title="Goal calendar"
              description="Tap a day for its details. Missing days are never counted as missed."
            />
            <Card style={styles.heatmapCard}>
              <StepHeatmap
                days={days}
                goal={DAILY_STEP_GOAL}
                selectedDate={selectedDate}
                onSelectDay={(day) => setSelectedDate(day.date)}
              />
              <DayDetail day={selectedDay} />
            </Card>
          </View>

          <View style={styles.section}>
            <SectionHeading
              title="Monthly activity"
              description="Steps per month, most recent first."
            />
            <Card style={styles.monthCard}>
              {recentMonths.map((month, index) => (
                <View key={month.key} style={styles.monthRow}>
                  <Text style={styles.monthLabel}>
                    {formatMonthLabel(month.key)} {month.key.slice(0, 4)}
                  </Text>
                  <View style={styles.monthBar}>
                    <ProgressBar
                      value={month.steps / bestMonthSteps}
                      trackColor={colors.surfaceInset}
                      height={6}
                      animate
                    />
                  </View>
                  <Text style={styles.monthSteps}>{formatNumber(month.steps)}</Text>
                  {index < recentMonths.length - 1 ? (
                    <View style={styles.monthDivider} />
                  ) : null}
                </View>
              ))}
            </Card>
          </View>

          <View style={styles.section}>
            <SectionHeading
              title="Milestones"
              description="Highlights from your tracked history."
            />
            <View style={styles.milestoneGrid}>
              <Card style={styles.milestone}>
                <Text style={styles.milestoneLabel}>Total distance</Text>
                <Text style={styles.milestoneValue}>{formatMiles(totalMiles)} mi</Text>
              </Card>
              <Card style={styles.milestone}>
                <Text style={styles.milestoneLabel}>Goal days</Text>
                <Text style={styles.milestoneValue}>{milestones.goalDays}</Text>
              </Card>
              <Card style={styles.milestone}>
                <Text style={styles.milestoneLabel}>Longest streak</Text>
                <Text style={styles.milestoneValue}>
                  {milestones.longestStreak} days
                </Text>
              </Card>
              <Card style={styles.milestone}>
                <Text style={styles.milestoneLabel}>Best day</Text>
                <Text style={styles.milestoneValue}>
                  {milestones.bestDay
                    ? formatNumber(milestones.bestDay.steps)
                    : '--'}
                </Text>
                {milestones.bestDay ? (
                  <Text style={styles.milestoneHint}>
                    {formatDayLabel(milestones.bestDay.date)}
                  </Text>
                ) : null}
              </Card>
            </View>
          </View>
        </>
      ) : null}

      {isReady && !hasHistory ? (
        <EmptyState
          icon="calendar-outline"
          title="No step history yet"
          message="Once Health Connect has daily step totals, they will appear here as charts and a calendar heatmap."
          style={styles.topGap}
        />
      ) : null}
    </Screen>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    screen: {
      paddingBottom: spacing.xxl,
    },
    topGap: {
      marginTop: responsive.sectionGap,
    },
    hero: {
      marginTop: responsive.sectionGap,
      gap: spacing.sm,
    },
    heroHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    heroPercent: {
      fontSize: responsive.font(fontSizes.display),
      lineHeight: responsive.font(44),
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
    },
    heroStats: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    heroStat: {
      flex: 1,
      gap: 2,
    },
    heroStatValue: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    heroStatLabel: {
      fontSize: fontSizes.xs,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    heroDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: 'stretch',
      backgroundColor: colors.divider,
    },
    periodRow: {
      flexDirection: responsive.isCompact ? 'column' : 'row',
      gap: spacing.md,
      marginTop: spacing.md,
    },
    periodCard: {
      flex: 1,
      minWidth: 0,
      gap: spacing.xs,
    },
    periodValue: {
      fontSize: responsive.font(fontSizes.xxl),
      lineHeight: responsive.font(34),
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
    },
    deltaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    deltaText: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.medium,
    },
    deltaMuted: {
      fontSize: fontSizes.xs,
      color: colors.textMuted,
    },
    section: {
      marginTop: responsive.sectionGap,
      gap: spacing.md,
    },
    bars: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    barColumn: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.xs,
      minWidth: 24,
    },
    barTrack: {
      width: '100%',
      maxWidth: responsive.isTabletUp ? 44 : 36,
      height: responsive.isTabletUp ? 120 : BAR_TRACK_HEIGHT,
      borderRadius: radii.sm,
      backgroundColor: colors.surfaceInset,
      justifyContent: 'flex-end',
      overflow: 'hidden',
    },
    barFill: {
      width: '100%',
      borderRadius: radii.sm,
    },
    barLabel: {
      fontSize: fontSizes.xs,
      color: colors.textMuted,
    },
    barNote: {
      flexBasis: '100%',
      marginTop: spacing.xs,
    },
    heatmapCard: {
      gap: spacing.md,
    },
    monthCard: {
      gap: spacing.sm,
    },
    monthRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexWrap: 'wrap',
      paddingVertical: spacing.xs,
    },
    monthLabel: {
      width: responsive.isCompact ? 64 : 84,
      fontSize: responsive.font(fontSizes.sm),
      fontWeight: fontWeights.medium,
      color: colors.text,
    },
    monthBar: {
      flex: 1,
      minWidth: 60,
    },
    monthSteps: {
      width: responsive.isCompact ? 56 : 72,
      textAlign: 'right',
      fontSize: responsive.font(fontSizes.sm),
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    monthDivider: {
      flexBasis: '100%',
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
      marginTop: spacing.xs,
    },
    milestoneGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    milestone: {
      flexBasis: responsive.isTabletUp ? '23%' : responsive.isCompact ? '100%' : '45%',
      flexGrow: 1,
      minWidth: 0,
      gap: 2,
    },
    milestoneLabel: {
      fontSize: fontSizes.xs,
      color: colors.textMuted,
    },
    milestoneValue: {
      fontSize: fontSizes.xl,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    milestoneHint: {
      fontSize: fontSizes.xs,
      color: colors.textMuted,
    },
    detail: {
      gap: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    detailHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    detailDate: {
      flex: 1,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    detailStats: {
      flexDirection: 'row',
      gap: spacing.lg,
    },
    detailStat: {
      flex: 1,
      gap: 2,
    },
    detailValue: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    stateIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    stateAction: {
      alignSelf: 'flex-start',
      marginTop: spacing.xs,
    },
    errorText: {
      fontSize: fontSizes.xs,
      color: colors.error,
    },
  });
