import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Badge,
  Button,
  Card,
  LoadingState,
  ProgressBar,
  ScreenHeader,
} from '../../components';
import { useAuth } from '../../providers/AuthProvider';
import { useMapSettings } from '../../providers/MapSettingsProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { WALKING_STATUS } from '../health/useWalkingStats';
import { DEFAULT_BASEMAP_ID, resolveEffectiveBasemapId } from '../map/mapConfig';
import { MapRenderer } from '../map/renderers/MapRenderer';
import { formatDistanceMiles, formatDuration } from '../route-planner/routeFormatting';
import { ACTIVE_ROUTE_STATUS } from './activeRouteMapping';
import {
  JOURNEY_PROGRESS_STATE,
  formatStepCount,
} from './journeyProgress';
import { formatJourneyDate, getFinalProgress } from './journeyFormatting';
import { useActiveRoute } from './useActiveRoutes';
import { useAutoCompleteJourneys } from './useAutoCompleteJourneys';
import { useJourneyProgress } from './useJourneyProgress';

function statusTone(status) {
  if (status === ACTIVE_ROUTE_STATUS.COMPLETED) {
    return 'success';
  }

  if (status === ACTIVE_ROUTE_STATUS.ABANDONED) {
    return 'warning';
  }

  return 'primary';
}

function PlaceRow({ kind, location }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const isStart = kind === 'start';

  return (
    <View style={styles.placeRow}>
      <View
        style={[
          styles.placeDot,
          { backgroundColor: isStart ? colors.primary : colors.error },
        ]}
      />
      <Text style={styles.placeKind}>{isStart ? 'Start' : 'Destination'}</Text>
      <Text style={[textStyles.body, styles.placeName]} numberOfLines={1}>
        {location?.name ?? 'Unknown'}
      </Text>
    </View>
  );
}

export function JourneyDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { user } = useAuth();
  const { rotationEnabled } = useMapSettings();
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const journeyQuery = useActiveRoute(user?.id, id);
  const journey = journeyQuery.data;
  const finalProgress = journey ? getFinalProgress(journey) : null;
  const startedLabel = formatJourneyDate(journey?.startedAt);
  const finishedLabel = formatJourneyDate(journey?.completedAt);
  const isFinished =
    journey?.status === ACTIVE_ROUTE_STATUS.COMPLETED ||
    journey?.status === ACTIVE_ROUTE_STATUS.ABANDONED;
  const activeJourneys = useMemo(
    () => (journey?.status === ACTIVE_ROUTE_STATUS.ACTIVE ? [journey] : []),
    [journey],
  );
  const progress = useJourneyProgress(activeJourneys, {
    enabled: Boolean(user?.id) && activeJourneys.length > 0,
    // The Current Routes section already owns focus refreshes; opening details
    // should reuse its cached Health Connect result instead of reading again.
    refreshOnFocus: false,
  });
  useAutoCompleteJourneys({
    userId: user?.id,
    journeys: activeJourneys,
    progressById: progress.progressById,
    enabled: Boolean(user?.id) && activeJourneys.length > 0,
  });
  const journeyProgress = journey
    ? progress.progressById[journey.id]
    : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.headerWrap}>
        <ScreenHeader onBack={() => router.back()} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!user ? (
          <Card style={styles.stateCard}>
            <Text style={textStyles.subheading}>Sign in required</Text>
            <Text style={textStyles.bodyMuted}>
              Sign in to view this journey.
            </Text>
            <Button
              variant="secondary"
              label="Go to profile"
              icon="person-circle-outline"
              onPress={() => router.navigate('/profile')}
              style={styles.stateAction}
            />
          </Card>
        ) : journeyQuery.isLoading ? (
          <LoadingState message="Loading journey…" />
        ) : journeyQuery.isError ? (
          <Card style={styles.stateCard}>
            <Text style={textStyles.subheading}>
              Couldn’t load this journey
            </Text>
            <Text style={textStyles.bodyMuted}>
              {journeyQuery.error.message}
            </Text>
            <Button
              variant="secondary"
              label="Try again"
              icon="refresh"
              onPress={() => journeyQuery.refetch()}
              style={styles.stateAction}
            />
          </Card>
        ) : journey ? (
          <>
            <Card style={styles.card}>
              <View style={styles.titleRow}>
                <View style={styles.titleWrap}>
                  <Text style={textStyles.subheading}>{journey.name}</Text>
                  <Text style={textStyles.caption}>
                    {journey.savedRouteId
                      ? 'Started from a saved route. Route details are preserved in this journey.'
                      : 'The original saved route is gone, so this journey uses its preserved route snapshot.'}
                  </Text>
                </View>
                <Badge
                  label={journey.statusLabel}
                  tone={statusTone(journey.status)}
                  dot
                />
              </View>

              <View style={styles.dateGrid}>
                <View style={styles.dateItem}>
                  <Text style={textStyles.caption}>Started</Text>
                  <Text style={styles.dateValue}>
                    {startedLabel ?? 'Unknown'}
                  </Text>
                </View>
                <View style={styles.dateItem}>
                  <Text style={textStyles.caption}>
                    {isFinished ? 'Finished' : 'Status'}
                  </Text>
                  <Text style={styles.dateValue}>
                    {isFinished
                      ? finishedLabel ?? 'Unknown'
                      : 'In progress'}
                  </Text>
                </View>
              </View>
            </Card>

            <Card style={styles.card}>
              <Text style={textStyles.subheading}>Route</Text>
              <View style={styles.places}>
                <PlaceRow kind="start" location={journey.startingLocation} />
                <PlaceRow
                  kind="destination"
                  location={journey.destinationLocation}
                />
              </View>

              <View style={styles.metaRow}>
                <Badge
                  label={formatDistanceMiles(journey.route.distanceMiles)}
                  tone="primary"
                />
                <Badge
                  label={formatDuration(journey.route.durationSeconds)}
                  tone="neutral"
                />
                <Badge
                  label={`${journey.waypoints.length} ${
                    journey.waypoints.length === 1 ? 'stop' : 'stops'
                  }`}
                  tone="neutral"
                />
              </View>
            </Card>

            {journey.route.geometry ? (
              <>
                <View style={styles.mapContainer}>
                  <MapRenderer
                    basemap={resolveEffectiveBasemapId(
                      DEFAULT_BASEMAP_ID,
                      theme.mode,
                    )}
                    rotationEnabled={rotationEnabled}
                    route={journey.route}
                  />
                </View>
                <Text style={styles.mapCaption}>
                  Route geometry preserved from when this journey started.
                </Text>
              </>
            ) : null}

            <Card style={styles.card}>
              <Text style={textStyles.subheading}>Progress</Text>
              {finalProgress ? (
                <>
                  <ProgressBar
                    value={finalProgress.progress}
                    accessibilityLabel="Final journey progress"
                    height={8}
                  />
                  <Text style={textStyles.caption}>
                    {formatDistanceMiles(finalProgress.miles)} of{' '}
                    {formatDistanceMiles(journey.route.distanceMiles)} walked
                    when this journey finished.
                  </Text>
                </>
              ) : isFinished ? (
                <Text style={textStyles.bodyMuted}>
                  No final distance was recorded for this journey.
                </Text>
              ) : journeyProgress?.state === JOURNEY_PROGRESS_STATE.READY ? (
                <>
                  <ProgressBar
                    value={journeyProgress.progress}
                    accessibilityLabel="Journey progress"
                    height={8}
                    animate
                  />
                  <Text style={textStyles.caption}>
                    {formatStepCount(journeyProgress.steps)} steps ·{' '}
                    {formatDistanceMiles(journeyProgress.distanceMiles)} of{' '}
                    {formatDistanceMiles(journeyProgress.routeMiles)}
                  </Text>
                  <View style={styles.progressMeta}>
                    <Text style={textStyles.caption}>
                      {journeyProgress.percent}% complete
                    </Text>
                    <Text style={textStyles.caption}>
                      {formatDistanceMiles(journeyProgress.remainingMiles)} left
                    </Text>
                  </View>
                </>
              ) : journeyProgress?.state === JOURNEY_PROGRESS_STATE.NO_DATA ? (
                <Text style={textStyles.bodyMuted}>
                  No Health Connect activity since this journey started.
                </Text>
              ) : journeyProgress?.state === JOURNEY_PROGRESS_STATE.ERROR ? (
                <Text style={[textStyles.caption, styles.errorText]}>
                  {journeyProgress.message}
                </Text>
              ) : journeyProgress?.state === JOURNEY_PROGRESS_STATE.BLOCKED ? (
                <>
                  <Text style={textStyles.bodyMuted}>
                    {progress.status === WALKING_STATUS.PERMISSION_REQUIRED
                      ? 'Health Connect step permission is needed to calculate progress.'
                      : progress.message ??
                        'Health Connect is not available, so progress cannot be read.'}
                  </Text>
                  {progress.status === WALKING_STATUS.PERMISSION_REQUIRED ? (
                    <Button
                      variant="secondary"
                      label={
                        progress.connecting
                          ? 'Connecting…'
                          : 'Connect Health Connect'
                      }
                      icon="link-outline"
                      loading={progress.connecting}
                      onPress={() => progress.requestPermission()}
                      style={styles.stateAction}
                    />
                  ) : null}
                  {progress.connectError ? (
                    <Text style={[textStyles.caption, styles.errorText]}>
                      {progress.connectError}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={textStyles.bodyMuted}>
                  Reading Health Connect…
                </Text>
              )}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    headerWrap: {
      padding: spacing.md,
    },
    content: {
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
    },
    card: {
      gap: spacing.sm,
    },
    stateCard: {
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    stateAction: {
      marginTop: spacing.xs,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    titleWrap: {
      flex: 1,
      gap: 2,
    },
    dateGrid: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    dateItem: {
      flex: 1,
      gap: 2,
    },
    dateValue: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
      color: colors.text,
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
    placeKind: {
      width: 76,
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
      color: colors.textMuted,
      textTransform: 'uppercase',
    },
    placeName: {
      flex: 1,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    mapContainer: {
      height: 240,
      overflow: 'hidden',
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceInset,
    },
    mapCaption: {
      fontSize: fontSizes.xs,
      color: colors.textMuted,
      paddingHorizontal: spacing.xs,
    },
    progressMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    errorText: {
      color: colors.error,
    },
  });
