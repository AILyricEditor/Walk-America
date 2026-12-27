import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, LoadingState } from '../../components';
import { useSectionBack } from '../../hooks/useSectionBack';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { spacing } from '../../theme';
import { MapCanvas } from '../map/MapCanvas';
import { todayProgressBounds } from '../map/mapConfig';
import { ACTIVE_ROUTE_STATUS } from './activeRouteMapping';
import { useActiveRoute } from './useActiveRoutes';
import { useJourneyProgress } from './useJourneyProgress';

// Extra breathing room so the fitted route is not hidden behind the header
// or the map controls.
const JOURNEY_MAP_FIT_PADDING = { top: 110, bottom: 72, left: 56, right: 88 };

/**
 * Full-screen journey map: the same MapLibre canvas, header and controls as
 * the Map tab, with this journey's route (and live progress when available)
 * drawn on top.
 */
export function JourneyMapScreen() {
  const params = useLocalSearchParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const goBack = useSectionBack();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const mapRef = useRef(null);
  const journeyQuery = useActiveRoute(user?.id, id);
  const journey = journeyQuery.data;
  const activeJourneys = useMemo(
    () =>
      journey?.status === ACTIVE_ROUTE_STATUS.ACTIVE ? [journey] : [],
    [journey],
  );
  const progress = useJourneyProgress(activeJourneys, {
    enabled: Boolean(user?.id) && activeJourneys.length > 0,
    refreshOnFocus: false,
  });
  const journeyProgress = journey
    ? progress.progressById[journey.id]
    : null;
  const todayBounds = useMemo(
    () => todayProgressBounds(journeyProgress),
    [journeyProgress],
  );
  const hasRouteGeometry = Boolean(journey?.route?.geometry);

  return (
    <MapCanvas
      mapRef={mapRef}
      onBack={goBack}
      showControls={hasRouteGeometry}
      fitBounds={journey?.route?.bounds ?? null}
      centerTodayBounds={todayBounds}
      mapProps={{
        route: journey?.route ?? null,
        progress: journeyProgress?.segments ? journeyProgress : null,
        fitPadding: JOURNEY_MAP_FIT_PADDING,
      }}
    >
      {!user ? (
        <View style={styles.stateWrap}>
          <Card style={styles.stateCard}>
            <Text style={textStyles.subheading}>Sign in required</Text>
            <Text style={textStyles.bodyMuted}>
              Sign in to open this journey map.
            </Text>
          </Card>
        </View>
      ) : journeyQuery.isLoading ? (
        <View style={styles.stateWrap}>
          <LoadingState message="Loading journey map…" />
        </View>
      ) : journeyQuery.isError ? (
        <View style={styles.stateWrap}>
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
        </View>
      ) : !hasRouteGeometry ? (
        <View style={styles.stateWrap}>
          <Card style={styles.stateCard}>
            <Text style={textStyles.subheading}>Route unavailable</Text>
            <Text style={textStyles.bodyMuted}>
              This journey has no route geometry to display.
            </Text>
          </Card>
        </View>
      ) : null}
    </MapCanvas>
  );
}

const createStyles = (_, responsive) =>
  StyleSheet.create({
    stateWrap: {
      flex: 1,
      paddingHorizontal: responsive.gutter,
      paddingTop: spacing.md,
    },
    stateCard: {
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    stateAction: {
      marginTop: spacing.xs,
    },
  });
