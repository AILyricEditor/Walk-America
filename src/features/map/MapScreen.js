import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppBottomSheet } from '../../components';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { useRouter } from 'expo-router';
import { useJourneyProgress } from '../active-routes/useJourneyProgress';
import { useCurrentRoutes } from '../active-routes/useActiveRoutes';
import {
  RoutePlannerCreateButton,
  RoutePlannerFeedback,
  RoutePlannerFields,
} from '../route-planner/RoutePlannerForm';
import { useRoutePlanner } from '../route-planner/useRoutePlanner';
import { useSavedRoute, useSavedRoutes } from '../saved-routes/useSavedRoutes';
import { MapCanvas } from './MapCanvas';
import { combineRouteGeometries, routeLabelCoordinate } from './mapConfig';
import { JOURNEY_PROGRESS_STATE } from '../active-routes/journeyProgress';

/**
 * The Map tab: the shared map canvas plus the route planner.
 *
 * The planner stays active (markers, map taps) after its sheet is dismissed,
 * so points can still be dropped on the map; the Plan Route button brings the
 * sheet back.
 *
 * Reused by /route-creation with `showStoredRoutes={false}` so that page shows
 * the same UI without every saved route drawn on the map, and with an
 * `initialRouteId` that loads a saved route into the planner.
 */
export function MapScreen({
  onBack,
  initialRouteId = null,
  showStoredRoutes = true,
  showPlanner = true,
  autoOpenPlanner = false,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const mapRef = useRef(null);
  const router = useRouter();
  const [plannerOpen, setPlannerOpen] = useState(autoOpenPlanner);
  const [plannerSheetOpen, setPlannerSheetOpen] = useState(autoOpenPlanner);
  const planner = useRoutePlanner();
  const { routeMutation } = planner;
  const plannerInteractive = plannerOpen && !routeMutation.isPending;
  const { user } = useAuth();
  const savedRoutes = useSavedRoutes(showStoredRoutes ? user?.id : null);
  const currentRoutes = useCurrentRoutes(showStoredRoutes ? user?.id : null);
  const savedRouteQuery = useSavedRoute(user?.id, initialRouteId);
  const restoredIdRef = useRef(null);

  // Journey progress for the current (active) routes, so tooltip content
  // reflects the actual progress of each route.
  const activeJourneys = useMemo(
    () => (currentRoutes.data ?? []).filter((journey) => journey),
    [currentRoutes.data],
  );
  const journeyProgress = useJourneyProgress(
    activeJourneys,
    { enabled: Boolean(user?.id) && activeJourneys.length > 0 },
  );
  const progressById = journeyProgress.progressById;

  // Open a saved route in the planner when the page was entered with a routeId.
  useEffect(() => {
    const saved = savedRouteQuery.data;
    if (
      !saved ||
      saved.id !== initialRouteId ||
      restoredIdRef.current === saved.id
    ) {
      return;
    }

    restoredIdRef.current = saved.id;
    planner.loadSavedRoute(saved);
  }, [initialRouteId, savedRouteQuery.data]);

  // One MapLibre route source holds every saved route, every in-progress
  // journey, and the route currently being planned.
  const displayedRoutes = useMemo(() => {
    const combined = combineRouteGeometries([
      ...(showStoredRoutes
        ? (savedRoutes.data ?? []).map((saved) => saved.route)
        : []),
      ...(showStoredRoutes
        ? (currentRoutes.data ?? []).map((journey) => journey.route)
        : []),
      ...(planner.route ? [planner.route] : []),
    ]);

    if (combined && planner.route?.stops?.length) {
      return { ...combined, stops: planner.route.stops };
    }

    return combined;
  }, [showStoredRoutes, savedRoutes.data, currentRoutes.data, planner.route]);

  // Map saved routes to any active journey started from them, so their
  // tooltips can open the corresponding /journey/[id] page.
  const activeJourneyBySavedRouteId = useMemo(() => {
    const bySavedRouteId = {};
    (currentRoutes.data ?? []).forEach((journey) => {
      if (journey.savedRouteId) {
        bySavedRouteId[journey.savedRouteId] = journey.id;
      }
    });
    return bySavedRouteId;
  }, [currentRoutes.data]);

  // Compute tooltips for each displayed route
  const tooltips = useMemo(() => {
    const tooltips = [];
    const pushTooltip = (id, route, title, { onPress, journeyId } = {}) => {
      const coord = routeLabelCoordinate(route);
      if (!coord) {
        return;
      }

      const totalMiles = Number(route?.distanceMiles) || 0;
      tooltips.push({
        id,
        coordinates: coord,
        title: title ?? route?.name ?? 'Route',
        content: `${totalMiles.toFixed(1)}mi left • 0% Complete`,
        open: true,
        ...(onPress ? { onPress } : {}),
        ...(journeyId ? { journeyId } : {}),
      });
    };

    // Saved routes
    (savedRoutes.data ?? []).forEach((saved) => {
      const journeyId = activeJourneyBySavedRouteId[saved.id] ?? saved.id;
      pushTooltip(`saved-${saved.id}`, saved.route, saved.name, {
        journeyId,
        onPress: () =>
          router.push({ pathname: '/journey/[id]', params: { id: journeyId } }),
      });
    });

    // Current routes (journeys) — reflect actual progress from Health Connect
    (currentRoutes.data ?? []).forEach((journey) => {
      const coord = routeLabelCoordinate(journey.route);
      if (!coord) {
        return;
      }

      const progress = progressById?.[journey.id];
      // Use the journey's own route distance as the fallback "left" value.
      const routeMiles = Number(journey.route?.distanceMiles) || 0;
      let remainingMiles = routeMiles;
      let percent = 0;

      if (progress?.state === JOURNEY_PROGRESS_STATE.READY) {
        remainingMiles = Number(progress.remainingMiles);
        if (!Number.isFinite(remainingMiles)) {
          remainingMiles = routeMiles;
        }
        percent = Number(progress.percent);
        if (!Number.isFinite(percent)) {
          percent = 0;
        }
      }

      tooltips.push({
        id: `current-${journey.id}`,
        coordinates: coord,
        title: journey.name,
        content: `${remainingMiles.toFixed(1)}mi left • ${Math.min(Math.max(Math.round(percent), 0), 100)}% Complete`,
        open: true,
        journeyId: journey.id,
        onPress: () =>
          router.push({ pathname: '/journey/[id]', params: { id: journey.id } }),
      });
    });

    // Planner route
    if (planner.route) {
      pushTooltip(
        `planner-${planner.route.id ?? 'planner'}`,
        planner.route,
        planner.route.name ?? 'Planned Route',
      );
    }

    return tooltips;
  }, [
    showStoredRoutes,
    savedRoutes.data,
    currentRoutes.data,
    activeJourneyBySavedRouteId,
    planner.route,
    progressById,
    router,
  ]);

  const openPlanner = () => {
    setPlannerOpen(true);
    setPlannerSheetOpen(true);
  };

  return (
    <MapCanvas
      mapRef={mapRef}
      onBack={onBack}
      fitBounds={displayedRoutes?.bounds ?? null}
      onClearRoute={showPlanner ? planner.handleClearRoute : null}
      mapProps={{
        route: displayedRoutes,
        routeRequested: routeMutation.isPending,
        markers: plannerOpen ? planner.markers : [],
        onMarkerDragEnd: plannerInteractive
          ? planner.handleMarkerDragEnd
          : undefined,
        onMapTap: plannerInteractive ? planner.handleMapTap : undefined,
        tooltips,
      }}
    >
      {showPlanner ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: plannerSheetOpen }}
            onPress={openPlanner}
            style={({ pressed }) => [
              styles.planToggle,
              pressed && styles.planTogglePressed,
            ]}
          >
            <Ionicons
              name="trail-sign-outline"
              size={18}
              color={colors.primary}
            />
            <Text style={styles.planToggleLabel}>Plan Route</Text>
          </Pressable>

          <AppBottomSheet
            open={plannerSheetOpen}
            onClose={() => setPlannerSheetOpen(false)}
            scrollable
          >
            <RoutePlannerFields planner={planner} />
            <RoutePlannerFeedback planner={planner} />

            <View style={styles.sheetFooter}>
              <View style={styles.footerSummary}>
                <Text numberOfLines={1} style={styles.footerStopText}>
                  {planner.startingLocation?.name ?? 'Start'}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={14}
                  color={colors.textMuted}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.footerStopText, styles.footerStopEnd]}
                >
                  {planner.destinationLocation?.name ?? 'End'}
                </Text>
              </View>
              <RoutePlannerCreateButton planner={planner} />
            </View>
          </AppBottomSheet>
        </>
      ) : null}
    </MapCanvas>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    planToggle: {
      position: 'absolute',
      left: responsive.gutter,
      right: responsive.gutter,
      bottom: responsive.gutter,
      minHeight: responsive.touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    planTogglePressed: {
      backgroundColor: colors.surfaceInset,
    },
    planToggleLabel: {
      fontSize: responsive.font(fontSizes.md),
      fontWeight: fontWeights.semibold,
      color: colors.primary,
    },
    footerSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    sheetFooter: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    footerStopText: {
      flex: 1,
      fontSize: fontSizes.sm,
      color: colors.text,
    },
    footerStopEnd: {
      textAlign: 'right',
    },
  });
