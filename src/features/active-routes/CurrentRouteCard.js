import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FloatingInput } from '@/components/ui/floating-input';
import { StatefulButton } from '../../components/ui/stateful-button';

import { Button, Card, ContextMenu } from '../../components';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { useResponsiveThemedStyles, useTheme } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import {
  DEFAULT_BASEMAP_ID,
  JOURNEY_PROGRESS_COLORS,
  resolveEffectiveBasemapId,
} from '../map/mapConfig';
import { MapRenderer } from '../map/renderers/MapRenderer';
import {
  directionDetails,
  directionIcon,
} from '../route-planner/directionFormatting';
import {
  formatDistanceMiles,
  formatDuration,
} from '../route-planner/routeFormatting';
import { JourneyPlaceRow } from './JourneyPlaceRow';
import { JourneyProgressBar } from './JourneyProgressBar';
import { JOURNEY_PROGRESS_STATE } from './journeyProgress';

function formatSyncTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ProgressLegend() {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const entries = [
    { label: 'Completed', color: JOURNEY_PROGRESS_COLORS.completed },
    { label: 'Today', color: JOURNEY_PROGRESS_COLORS.today },
  ];

  return (
    <View style={styles.legend}>
      {entries.map((entry) => (
        <View key={entry.label} style={styles.legendItem}>
          <View
            style={[styles.legendDot, { backgroundColor: entry.color }]}
          />
          <Text style={textStyles.caption}>{entry.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function CurrentRouteCard({
  journey,
  progressState,
  onGiveUp,
  onOpenDetails,
  onOpenMap,
  onRename,
}) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const basemapId = resolveEffectiveBasemapId(DEFAULT_BASEMAP_ID, theme.mode);
  const [mode, setMode] = useState(null);
  const [draftName, setDraftName] = useState(journey.name);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [detailsHeight, setDetailsHeight] = useState(0);
  const detailsExpand = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReduceMotion();
  const directions = journey.route.directions ?? [];

  useEffect(() => {
    const animation = Animated.timing(detailsExpand, {
      toValue: detailsExpanded ? 1 : 0,
      duration: reduceMotion ? 0 : 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });

    animation.start();
    return () => animation.stop();
  }, [detailsExpanded, detailsExpand, reduceMotion]);

  const detailsAnimatedHeight = detailsExpand.interpolate({
    inputRange: [0, 1],
    outputRange: [0, detailsHeight],
  });
  const detailsAnimatedOpacity = detailsExpand.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 0, 1],
  });

  const submitRename = async () => {
    if (typeof onRename !== 'function') {
      return;
    }

    await onRename(journey.id, draftName);
    setMode(null);
  };

  const canRename = typeof onRename === 'function';

  return (
    <Card style={styles.card}>
      {mode === 'rename' ? (
        <View style={styles.editBlock}>
          <FloatingInput
            label="Journey name"
            value={draftName}
            onChangeText={setDraftName}
            autoFocus
            maxLength={120}
          />
          <View style={styles.editActions}>
            <StatefulButton
              size="sm"
              loadingText="Saving…"
              successText="Saved"
              errorText="Failed"
              onPress={submitRename}
            >
              Save name
            </StatefulButton>
            <Button
              size="sm"
              variant="ghost"
              label="Cancel"
              onPress={() => {
                setMode(null);
                setDraftName(journey.name);
              }}
            />
          </View>
        </View>
      ) : (
        <ContextMenu
          title="Journey actions"
          accessibilityLabel={`${journey.name} actions`}
          ellipsis={{ accessibilityLabel: 'Journey actions' }}
          groups={[
            [
              {
                key: 'open-route',
                label: 'Open route',
                icon: ({ color, size }) => (
                  <Ionicons
                    name="arrow-forward"
                    size={size}
                    color={color}
                    style={styles.menuArrow}
                  />
                ),
                onPress: onOpenDetails,
              },
              ...(canRename
                ? [
                    {
                      key: 'rename',
                      label: 'Rename',
                      icon: 'create-outline',
                      onPress: () => {
                        if (mode === 'rename') {
                          setMode(null);
                        } else {
                          setDraftName(journey.name);
                          setMode('rename');
                        }
                      },
                    },
                  ]
                : []),
            ],
            [
              {
                key: 'give-up',
                label: 'Give Up',
                icon: 'close-circle-outline',
                destructive: true,
                onPress: onGiveUp,
              },
            ],
          ]}
          style={styles.cardHeader}
        >
          <View style={styles.cardTitleWrap}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {journey.name}
            </Text>
          </View>
        </ContextMenu>
      )}

      <View style={styles.progressBlock}>
        {progressState?.state === JOURNEY_PROGRESS_STATE.READY ? (
          <>
            <View style={styles.progressSummary}>
              <Text style={styles.progressSummaryText} numberOfLines={1}>
                {formatDistanceMiles(progressState.remainingMiles)} remaining
              </Text>
              <Text
                style={[styles.progressSummaryText, styles.progressSummaryMuted]}
                numberOfLines={1}
              >
                {formatDistanceMiles(progressState.routeMiles)} total
              </Text>
            </View>
            <JourneyProgressBar progressState={progressState} />
            <ProgressLegend />
            {progressState.cached ? (
              <Text style={textStyles.caption}>
                Previously synchronized
                {progressState.syncedAt
                  ? ` • Last synced ${formatSyncTime(progressState.syncedAt)}`
                  : ''}
                . Reconnect Health Connect for fresh data.
              </Text>
            ) : null}
            {progressState.segments ? (
              <View style={styles.mapContainer}>
                <MapRenderer
                  basemap={basemapId}
                  route={journey.route}
                  progress={progressState}
                  showAttribution={false}
                />
                {onOpenMap ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open full screen journey map"
                    onPress={onOpenMap}
                    style={({ pressed }) => [
                      styles.mapExpandButton,
                      pressed && styles.mapExpandPressed,
                    ]}
                  >
                    <Ionicons
                      name="expand-outline"
                      size={18}
                      color={colors.primary}
                    />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </>
        ) : progressState?.state === JOURNEY_PROGRESS_STATE.NO_DATA ? (
          <Text style={textStyles.caption}>
            No activity since this route started.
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

      <View style={styles.actionRow}>
        <Button
          variant="secondary"
          label="Open Route"
          trailingIcon="arrow-forward"
          trailingIconStyle={{ transform: [{ rotate: '-45deg' }] }}
          onPress={onOpenDetails}
          style={styles.openRouteAction}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            detailsExpanded ? 'Hide route details' : 'Show route details'
          }
          accessibilityState={{ expanded: detailsExpanded }}
          onPress={() => setDetailsExpanded((expanded) => !expanded)}
          style={({ pressed }) => [
            styles.expandButton,
            pressed && styles.expandPressed,
          ]}
        >
          <Ionicons
            name={detailsExpanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </Pressable>
      </View>

      <Animated.View
        style={{
          height: detailsAnimatedHeight,
          opacity: detailsAnimatedOpacity,
          overflow: 'hidden',
        }}
      >
        <View
          style={styles.details}
          onLayout={(event) =>
            setDetailsHeight(event.nativeEvent.layout.height)
          }
        >
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {formatDistanceMiles(journey.route.distanceMiles)}
              </Text>
              <Text style={textStyles.caption}>Distance</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {formatDuration(journey.route.durationSeconds)}
              </Text>
              <Text style={textStyles.caption}>Walking time</Text>
            </View>
          </View>

          <View style={styles.places}>
            <JourneyPlaceRow kind="start" location={journey.startingLocation} />
            <JourneyPlaceRow
              kind="destination"
              location={journey.destinationLocation}
            />
          </View>

          {directions.length > 0 ? (
            <View style={styles.directions}>
              <View style={styles.directionsHeader}>
                <Ionicons
                  name="walk-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text style={textStyles.label}>Directions</Text>
                <Text style={textStyles.caption}>
                  {directions.length} steps
                </Text>
              </View>
              <ScrollView
                style={styles.directionsList}
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
              >
                {directions.map((direction) => (
                  <View key={direction.id} style={styles.directionRow}>
                    <View style={styles.directionIcon}>
                      <Ionicons
                        name={directionIcon(direction.type)}
                        size={16}
                        color={colors.primary}
                      />
                    </View>
                    <View style={styles.directionText}>
                      <Text style={styles.instruction}>
                        {direction.instruction}
                      </Text>
                      <Text style={textStyles.caption}>
                        {directionDetails(direction)}
                      </Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Animated.View>
    </Card>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    card: {
      // A fixed two-column grid on tablets and one full-width column on
      // phones. No flexGrow, so an odd last card keeps the same width instead
      // of stretching across the whole row.
      width: responsive.isTabletUp ? '48%' : '100%',
      flexGrow: 0,
      flexShrink: 0,
      minWidth: 0,
      gap: spacing.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardTitleWrap: {
      flex: 1,
      minWidth: 160,
    },
    cardTitle: {
      fontSize: responsive.font(fontSizes.lg),
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    // Ionicons' right arrow, tilted up like the card's "Open Route" glyph.
    menuArrow: {
      transform: [{ rotate: '-45deg' }],
    },
    editBlock: {
      gap: spacing.sm,
      paddingTop: spacing.xs,
    },
    editActions: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    progressBlock: {
      gap: spacing.sm,
      paddingTop: spacing.xs,
    },
    progressSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    progressSummaryText: {
      flexShrink: 1,
      fontSize: responsive.font(fontSizes.sm),
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    progressSummaryMuted: {
      color: colors.textMuted,
    },
    mapContainer: {
      height: 180,
      borderRadius: 12,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceInset,
    },
    mapExpandButton: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      zIndex: 2,
    },
    mapExpandPressed: {
      opacity: 0.8,
    },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    openRouteAction: {
      flex: 1,
    },
    expandButton: {
      width: Math.max(36, responsive.touchTarget - 4),
      height: Math.max(36, responsive.touchTarget - 4),
      borderRadius: Math.max(18, (responsive.touchTarget - 4) / 2),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    expandPressed: {
      opacity: 0.8,
    },
    details: {
      gap: spacing.md,
      paddingTop: spacing.xs,
    },
    places: {
      gap: spacing.xs,
    },
    stats: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    stat: {
      flex: 1,
      minWidth: 80,
    },
    statValue: {
      fontSize: responsive.font(fontSizes.lg),
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    statDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: 'stretch',
      backgroundColor: colors.divider,
    },
    directions: {
      gap: spacing.xs,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    directionsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    directionsList: {
      maxHeight: responsive.isLandscape ? 140 : 200,
    },
    directionRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    directionIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    directionText: {
      flex: 1,
      gap: 2,
    },
    instruction: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
      color: colors.text,
    },
    errorText: {
      color: colors.error,
    },
  });
