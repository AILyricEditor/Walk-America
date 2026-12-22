import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMapSettings } from '../../providers/MapSettingsProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { ScreenHeader } from '../../components/ScreenHeader';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { useAuth } from '../../providers/AuthProvider';
import { DEFAULT_SAVED_ROUTE } from '../saved-routes/defaultRoute';
import { useSavedRoute } from '../saved-routes/useSavedRoutes';
import { DEFAULT_BASEMAP_ID, resolveEffectiveBasemapId } from '../map/mapConfig';
import { MapRenderer } from '../map/renderers/MapRenderer';
import { RouteOverview } from './RouteOverview';
import { RoutePlannerForm } from './RoutePlannerForm';
import { useRoutePlanner } from './useRoutePlanner';

const WIDE_LAYOUT_WIDTH = 768;

export function RoutePlannerScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { rotationEnabled } = useMapSettings();
  const { buttons, colors, layout, surfaces, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams();
  const routeId = typeof params.routeId === 'string' && params.routeId ? params.routeId : null;
  const isDefaultRoute = routeId === DEFAULT_SAVED_ROUTE.id;
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const isWide = width >= WIDE_LAYOUT_WIDTH;
  const restoredIdRef = useRef(null);
  const planner = useRoutePlanner();
  const { routeMutation, route, restoredRoute } = planner;
  const savedRouteQuery = useSavedRoute(user?.id, isDefaultRoute ? null : routeId);

  useEffect(() => {
    const saved = isDefaultRoute ? DEFAULT_SAVED_ROUTE : savedRouteQuery.data;
    if (!saved || restoredIdRef.current === saved.id) {
      return;
    }

    restoredIdRef.current = saved.id;
    planner.loadSavedRoute(saved);
  }, [isDefaultRoute, savedRouteQuery.data]);

  const isOpeningSavedRoute =
    Boolean(routeId) &&
    !restoredRoute &&
    (isDefaultRoute ||
      savedRouteQuery.isLoading ||
      (savedRouteQuery.isSuccess &&
        restoredIdRef.current !== savedRouteQuery.data?.id));

  return (
    <SafeAreaView style={layout.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={[styles.content, isWide && styles.contentWide]}>
        <View style={[styles.panel, isWide && styles.panelWide]}>
          <ScreenHeader
            onBack={() => router.back()}
            action={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Saved routes"
                onPress={() => router.push('/saved-routes')}
                style={({ pressed }) => [
                  styles.backButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="bookmark-outline" size={20} color={colors.primary} />
              </Pressable>
            }
          />

          {routeId && !user && !isDefaultRoute ? (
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
              stops={planner.stops}
              onChangeLocations={planner.handleChangeLocations}
              onClearRoute={planner.handleClearRoute}
              canSave={!restoredRoute}
            />
          ) : (
            <RoutePlannerForm planner={planner} />
          )}
        </View>

        <View style={styles.mapContainer}>
          <MapRenderer
            basemap={resolveEffectiveBasemapId(DEFAULT_BASEMAP_ID, theme.mode)}
            rotationEnabled={rotationEnabled}
            route={route}
            routeRequested={routeMutation.isPending}
            markers={planner.markers}
            onMarkerDragEnd={
              routeMutation.isPending ? undefined : planner.handleMarkerDragEnd
            }
            onMapTap={routeMutation.isPending ? undefined : planner.handleMapTap}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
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
  mapContainer: {
    flex: 1,
    minHeight: 220,
    overflow: 'hidden',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInset,
  },
});
