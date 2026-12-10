import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  buttons,
  colors,
  fontSizes,
  fontWeights,
  layout,
  radii,
  spacing,
  surfaces,
  textStyles,
} from '../../theme';
import { ProgressBar } from '../../components/ProgressBar';
import { useAuth } from '../../providers/AuthProvider';
import { useSavedRoute } from '../saved-routes/useSavedRoutes';
import { DEFAULT_BASEMAP_ID } from '../map/mapConfig';
import { MapRenderer } from '../map/renderers/MapRenderer';
import { LocationSearchField } from './LocationSearchField';
import { RouteOverview } from './RouteOverview';
import { useWalkingRoute } from './useWalkingRoute';

const WIDE_LAYOUT_WIDTH = 768;

function WaypointAction({
  icon,
  text,
  accessibilityLabel,
  onPress,
  disabled = false,
  tone = 'primary',
}) {
  const color = disabled
    ? colors.textMuted
    : tone === 'error'
      ? colors.error
      : colors.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[styles.waypointAction, disabled && styles.waypointActionDisabled]}
    >
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.waypointActionText, { color }]}>{text}</Text>
    </Pressable>
  );
}

export function RoutePlannerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const routeId = typeof params.routeId === 'string' && params.routeId ? params.routeId : null;
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const isWide = width >= WIDE_LAYOUT_WIDTH;
  const nextWaypointId = useRef(1);
  const restoredIdRef = useRef(null);
  const [startingLocation, setStartingLocation] = useState(null);
  const [destinationLocation, setDestinationLocation] = useState(null);
  const [waypoints, setWaypoints] = useState([]);
  const [status, setStatus] = useState(null);
  const [restoredRoute, setRestoredRoute] = useState(null);
  const routeMutation = useWalkingRoute();
  const savedRouteQuery = useSavedRoute(user?.id, routeId);
  const route = restoredRoute ?? (routeMutation.isSuccess ? routeMutation.data : null);

  useEffect(() => {
    const saved = savedRouteQuery.data;
    if (!saved || restoredIdRef.current === saved.id) {
      return;
    }

    restoredIdRef.current = saved.id;
    setStartingLocation(saved.startingLocation);
    setDestinationLocation(saved.destinationLocation);
    setWaypoints(
      saved.waypoints.map((location, index) => ({
        id: `${saved.id}-${index}`,
        location,
      })),
    );
    setRestoredRoute(saved.route);
    setStatus(null);
    routeMutation.reset();
  }, [savedRouteQuery.data]);

  const resetRoute = () => {
    routeMutation.reset();
    setStatus(null);
    setRestoredRoute(null);
  };

  const handleStartChange = (location) => {
    setStartingLocation(location);
    resetRoute();
  };

  const handleDestinationChange = (location) => {
    setDestinationLocation(location);
    resetRoute();
  };

  const handleWaypointChange = (id, location) => {
    setWaypoints((current) =>
      current.map((waypoint) =>
        waypoint.id === id ? { ...waypoint, location } : waypoint,
      ),
    );
    resetRoute();
  };

  const handleAddWaypoint = () => {
    setWaypoints((current) => [
      ...current,
      { id: nextWaypointId.current, location: null },
    ]);
    nextWaypointId.current += 1;
    resetRoute();
  };

  const handleRemoveWaypoint = (id) => {
    setWaypoints((current) => current.filter((waypoint) => waypoint.id !== id));
    resetRoute();
  };

  const handleMoveWaypoint = (index, offset) => {
    setWaypoints((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) {
        return current;
      }

      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    resetRoute();
  };

  const handleCreateRoute = () => {
    if (!startingLocation || !destinationLocation) {
      setStatus({
        type: 'error',
        message: 'Select a starting point and destination from the search results.',
      });
      return;
    }

    if (waypoints.some((waypoint) => !waypoint.location)) {
      setStatus({
        type: 'error',
        message: 'Select a location for every stop, or remove the empty stop.',
      });
      return;
    }

    setStatus(null);
    setRestoredRoute(null);
    routeMutation.mutate({
      start: startingLocation,
      destination: destinationLocation,
      waypoints: waypoints.map((waypoint) => waypoint.location),
    });
  };

  const handleChangeLocations = () => {
    resetRoute();
  };

  const handleClearRoute = () => {
    resetRoute();
    setStartingLocation(null);
    setDestinationLocation(null);
    setWaypoints([]);
  };

  const markers = [
    startingLocation
      ? {
          id: 'start',
          kind: 'start',
          latitude: startingLocation.latitude,
          longitude: startingLocation.longitude,
        }
      : null,
    ...waypoints
      .filter((waypoint) => waypoint.location)
      .map((waypoint) => ({
        id: `waypoint-${waypoint.id}`,
        kind: 'waypoint',
        latitude: waypoint.location.latitude,
        longitude: waypoint.location.longitude,
      })),
    destinationLocation
      ? {
          id: 'end',
          kind: 'end',
          latitude: destinationLocation.latitude,
          longitude: destinationLocation.longitude,
        }
      : null,
  ].filter(Boolean);

  const handleMarkerDragEnd = ({ kind, latitude, longitude }) => {
    const draggedLocation = {
      id: `dropped-${kind}-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
      name: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
      description: 'Dropped pin',
      latitude,
      longitude,
    };

    const nextStart = kind === 'start' ? draggedLocation : startingLocation;
    const nextDestination =
      kind === 'end' ? draggedLocation : destinationLocation;

    if (kind === 'start') {
      setStartingLocation(draggedLocation);
    } else {
      setDestinationLocation(draggedLocation);
    }

    resetRoute();

    if (nextStart && nextDestination && waypoints.every((waypoint) => waypoint.location)) {
      routeMutation.mutate({
        start: nextStart,
        destination: nextDestination,
        waypoints: waypoints.map((waypoint) => waypoint.location),
      });
    }
  };

  const stops = [
    startingLocation,
    ...waypoints.map((waypoint) => waypoint.location),
    destinationLocation,
  ].filter(Boolean);

  const isOpeningSavedRoute =
    Boolean(routeId) &&
    !restoredRoute &&
    (savedRouteQuery.isLoading ||
      (savedRouteQuery.isSuccess &&
        restoredIdRef.current !== savedRouteQuery.data?.id));

  return (
    <SafeAreaView style={layout.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={[styles.content, isWide && styles.contentWide]}>
        <View style={[styles.panel, isWide && styles.panelWide]}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => router.back()}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.primary} />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={textStyles.title}>Route Planner</Text>
              <Text style={textStyles.bodyMuted}>
                Choose where your walk begins and ends.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Saved routes"
              onPress={() => router.push('/saved-routes')}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Ionicons name="bookmark-outline" size={20} color={colors.primary} />
            </Pressable>
          </View>

          {routeId && !user ? (
            <View style={[surfaces.card, styles.stateCard]}>
              <Text style={textStyles.subheading}>Sign in required</Text>
              <Text style={textStyles.bodyMuted}>Sign in to open a saved route.</Text>
            </View>
          ) : routeId && savedRouteQuery.isError ? (
            <View style={[surfaces.card, styles.stateCard]}>
              <Text style={textStyles.subheading}>Couldn’t open saved route</Text>
              <Text style={textStyles.bodyMuted}>{savedRouteQuery.error.message}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => savedRouteQuery.refetch()}
                style={[buttons.base, buttons.outline]}
              >
                <Text style={buttons.outlineLabel}>Try again</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.replace('/route-planner')}
                style={styles.actionLink}
              >
                <Text style={styles.actionLinkText}>Start a new route</Text>
              </Pressable>
            </View>
          ) : isOpeningSavedRoute ? (
            <View style={[surfaces.card, styles.stateCard]}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={textStyles.bodyMuted}>Opening saved route…</Text>
            </View>
          ) : route ? (
            <RouteOverview
              route={route}
              stops={stops}
              onChangeLocations={handleChangeLocations}
              onClearRoute={handleClearRoute}
              canSave={!restoredRoute}
            />
          ) : (
            <View style={[surfaces.card, styles.formCard]}>
              <LocationSearchField
                label="Starting Point"
                accessibilityLabel="Starting point"
                placeholder="City, state, address, or landmark"
                value={startingLocation}
                onChange={handleStartChange}
                disabled={routeMutation.isPending}
              />

              {waypoints.map((waypoint, index) => (
                <View key={waypoint.id} style={styles.waypoint}>
                  <LocationSearchField
                    label={`Stop ${index + 1}`}
                    accessibilityLabel={`Stop ${index + 1}`}
                    placeholder="City, state, address, or landmark"
                    value={waypoint.location}
                    onChange={(location) => handleWaypointChange(waypoint.id, location)}
                    disabled={routeMutation.isPending}
                  />
                  <View style={styles.waypointActions}>
                    <WaypointAction
                      icon="chevron-up"
                      text="Up"
                      accessibilityLabel={`Move stop ${index + 1} up`}
                      onPress={() => handleMoveWaypoint(index, -1)}
                      disabled={index === 0}
                    />
                    <WaypointAction
                      icon="chevron-down"
                      text="Down"
                      accessibilityLabel={`Move stop ${index + 1} down`}
                      onPress={() => handleMoveWaypoint(index, 1)}
                      disabled={index === waypoints.length - 1}
                    />
                    <WaypointAction
                      icon="close"
                      text="Remove"
                      accessibilityLabel={`Remove stop ${index + 1}`}
                      onPress={() => handleRemoveWaypoint(waypoint.id)}
                      tone="error"
                    />
                  </View>
                </View>
              ))}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add stop"
                onPress={handleAddWaypoint}
                style={({ pressed }) => [styles.addStop, pressed && styles.pressed]}
              >
                <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.addStopText}>Add stop</Text>
              </Pressable>

              <LocationSearchField
                label="Destination"
                accessibilityLabel="Destination"
                placeholder="City, state, address, or landmark"
                value={destinationLocation}
                onChange={handleDestinationChange}
                disabled={routeMutation.isPending}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create Route"
                accessibilityState={{ disabled: routeMutation.isPending }}
                disabled={routeMutation.isPending}
                onPress={handleCreateRoute}
                style={({ pressed }) => [
                  buttons.base,
                  buttons.primary,
                  routeMutation.isPending && buttons.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {routeMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Ionicons
                    name="trail-sign-outline"
                    size={18}
                    color={colors.textInverse}
                  />
                )}
                <Text style={buttons.label}>
                  {routeMutation.isPending ? 'Calculating route…' : 'Create Route'}
                </Text>
              </Pressable>

              {routeMutation.isPending && routeMutation.progress ? (
                <View style={styles.progress}>
                  <ProgressBar
                    value={
                      routeMutation.progress.total > 0
                        ? routeMutation.progress.completed / routeMutation.progress.total
                        : 0
                    }
                  />
                  <Text style={textStyles.caption}>
                    {routeMutation.progress.total > 1
                      ? `Routing section ${Math.min(
                          routeMutation.progress.completed + 1,
                          routeMutation.progress.total,
                        )} of ${routeMutation.progress.total}…`
                      : 'Finding your walking route…'}
                  </Text>
                </View>
              ) : null}

              {status ? (
                <Text
                  style={[
                    textStyles.caption,
                    status.type === 'error' ? styles.errorText : styles.infoText,
                  ]}
                >
                  {status.message}
                </Text>
              ) : null}

              {routeMutation.isError ? (
                <Text style={[textStyles.caption, styles.errorText]}>
                  {routeMutation.error.message}
                </Text>
              ) : null}

              {!status && !routeMutation.isError ? (
                <Text style={textStyles.caption}>
                  No route planned yet. The map shows your saved cross-country journey.
                </Text>
              ) : null}
            </View>
          )}
        </View>

        <View style={styles.mapContainer}>
          <MapRenderer
            basemap={DEFAULT_BASEMAP_ID}
            route={route}
            markers={markers}
            onMarkerDragEnd={
              routeMutation.isPending ? undefined : handleMarkerDragEnd
            }
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  contentWide: {
    flexDirection: 'row',
  },
  panel: {
    gap: spacing.md,
  },
  panelWide: {
    width: 360,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.8,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  formCard: {
    gap: spacing.md,
  },
  stateCard: {
    gap: spacing.sm,
  },
  actionLink: {
    paddingVertical: spacing.xs,
  },
  actionLinkText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  progress: {
    gap: spacing.xs,
  },
  waypoint: {
    gap: spacing.xs,
  },
  waypointActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
  },
  waypointAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  waypointActionDisabled: {
    opacity: 0.4,
  },
  waypointActionText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
  },
  addStop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  addStopText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  mapContainer: {
    flex: 1,
    minHeight: 220,
    overflow: 'hidden',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  errorText: {
    color: colors.error,
    fontWeight: fontWeights.medium,
  },
  infoText: {
    color: colors.primary,
    fontWeight: fontWeights.medium,
  },
});
