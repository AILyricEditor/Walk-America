import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, ProgressBar } from '../../components';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { formatDistanceMiles } from '../route-planner/routeFormatting';
import { ACTIVE_ROUTE_STATUS_LABELS } from './activeRouteMapping';
import {
  JOURNEY_PROGRESS_STATE,
  formatStepCount,
} from './journeyProgress';
import { formatJourneyDate } from './journeyFormatting';

export function CurrentRouteCard({
  journey,
  progressState,
  onGiveUp,
  onOpenDetails,
}) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const [menuOpen, setMenuOpen] = useState(false);
  const startedLabel = formatJourneyDate(journey.startedAt);

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {journey.name}
          </Text>
          {startedLabel ? (
            <Text style={textStyles.caption}>Started {startedLabel}</Text>
          ) : null}
        </View>
        <View style={styles.headerActions}>
          <Badge label={ACTIVE_ROUTE_STATUS_LABELS.active} tone="primary" dot />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Journey actions"
            onPress={() => setMenuOpen((open) => !open)}
            style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={18}
              color={colors.textMuted}
            />
          </Pressable>
        </View>
      </View>

      {menuOpen ? (
        <View style={styles.menu}>
          <Button
            variant="ghost"
            size="sm"
            label="Give Up"
            icon="close-circle-outline"
            textStyle={{ color: colors.destructiveText }}
            onPress={() => {
              setMenuOpen(false);
              onGiveUp();
            }}
          />
        </View>
      ) : null}

      <View style={styles.places}>
        <View style={styles.placeRow}>
          <View style={[styles.placeDot, styles.startDot]} />
          <Text style={styles.place} numberOfLines={1}>
            {journey.startingLocation?.name ?? 'Unknown start'}
          </Text>
        </View>
        <View style={styles.placeRow}>
          <View style={[styles.placeDot, styles.endDot]} />
          <Text style={styles.place} numberOfLines={1}>
            {journey.destinationLocation?.name ?? 'Unknown destination'}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <Badge
          label={formatDistanceMiles(journey.route.distanceMiles)}
          tone="primary"
        />
        {journey.savedRouteId ? (
          <Badge label="From saved route" tone="neutral" />
        ) : null}
      </View>

      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={textStyles.label}>Progress</Text>
          {progressState?.state === JOURNEY_PROGRESS_STATE.READY ? (
            <Badge label="Health Connect" tone="primary" dot />
          ) : progressState?.state === JOURNEY_PROGRESS_STATE.NO_DATA ? (
            <Badge label="No data" tone="neutral" />
          ) : progressState?.state === JOURNEY_PROGRESS_STATE.ERROR ? (
            <Badge label="Read error" tone="error" />
          ) : progressState?.state === JOURNEY_PROGRESS_STATE.BLOCKED ? (
            <Badge label="Health Connect" tone="warning" />
          ) : (
            <Badge label="Loading" tone="neutral" />
          )}
        </View>

        {progressState?.state === JOURNEY_PROGRESS_STATE.READY ? (
          <>
            <ProgressBar
              value={progressState.progress}
              accessibilityLabel="Journey progress"
              height={8}
              animate
            />
            <View style={styles.progressStats}>
              <View style={styles.progressStat}>
                <Text style={styles.progressValue}>
                  {formatDistanceMiles(progressState.distanceMiles)}
                </Text>
                <Text style={textStyles.caption}>Travelled</Text>
              </View>
              <View style={styles.progressStat}>
                <Text style={styles.progressValue}>
                  {formatDistanceMiles(progressState.remainingMiles)}
                </Text>
                <Text style={textStyles.caption}>Remaining</Text>
              </View>
              <View style={styles.progressStat}>
                <Text style={styles.progressValue}>
                  {progressState.percent}%
                </Text>
                <Text style={textStyles.caption}>Complete</Text>
              </View>
            </View>
            <Text style={textStyles.caption}>
              {formatStepCount(progressState.steps)} steps from Health Connect
            </Text>
          </>
        ) : progressState?.state === JOURNEY_PROGRESS_STATE.NO_DATA ? (
          <Text style={textStyles.caption}>
            No Health Connect activity since this route started.
          </Text>
        ) : progressState?.state === JOURNEY_PROGRESS_STATE.ERROR ? (
          <Text style={[textStyles.caption, styles.errorText]}>
            {progressState.message}
          </Text>
        ) : progressState?.state === JOURNEY_PROGRESS_STATE.BLOCKED ? (
          <Text style={textStyles.caption}>
            Connect Health Connect to calculate progress for this route.
          </Text>
        ) : (
          <Text style={textStyles.caption}>Reading Health Connect…</Text>
        )}
      </View>

      <Button
        variant="secondary"
        label="Open details"
        icon="information-circle-outline"
        onPress={onOpenDetails}
      />
    </Card>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    card: {
      gap: spacing.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardTitleWrap: {
      flex: 1,
      gap: 2,
    },
    cardTitle: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    menuButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    pressed: {
      opacity: 0.8,
    },
    menu: {
      alignItems: 'flex-start',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
      paddingTop: spacing.xs,
    },
    places: {
      gap: spacing.xs,
    },
    placeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    placeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    startDot: {
      backgroundColor: colors.primary,
    },
    endDot: {
      backgroundColor: colors.error,
    },
    place: {
      flex: 1,
      fontSize: fontSizes.sm,
      color: colors.text,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    progressBlock: {
      gap: spacing.xs,
      paddingTop: spacing.xs,
    },
    progressHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    progressStats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    progressStat: {
      flexGrow: 1,
      flexBasis: 90,
      gap: 2,
      minWidth: 0,
    },
    progressValue: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    errorText: {
      color: colors.error,
    },
  });
