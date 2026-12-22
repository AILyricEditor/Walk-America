import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { Screen } from '../../components/Screen';
import { useDrawer } from '../../components/ui/drawer';
import { useMapSettings } from '../../providers/MapSettingsProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { RoutePlannerCreateButton, RoutePlannerFeedback, RoutePlannerFields } from '../route-planner/RoutePlannerForm';
import { useRoutePlanner } from '../route-planner/useRoutePlanner';
import { MapControls } from './MapControls';
import { getCurrentLocation } from './location';
import {
  BASEMAP_OPTIONS,
  DEFAULT_BASEMAP_ID,
  basemapPreviewUrl,
  resolveEffectiveBasemapId,
} from './mapConfig';
import { MapRenderer } from './renderers/MapRenderer';

const LOCATION_MESSAGES = {
  denied: 'Location permission denied',
  unavailable: 'Location unavailable',
};

// Street/Satellite toggle: slot size and the thumbnail inside it.
const BASEMAP_SLOT_WIDTH = 52;
const BASEMAP_SLOT_HEIGHT = 40;
const BASEMAP_THUMB_SIZE = 32;

// Below this width the map is treated as a mobile layout.
const MOBILE_BREAKPOINT = 768;

// Sheet heights as a fraction of the map area: normal, and collapsed.
const NORMAL_SHEET_RATIO = 0.7;
const COLLAPSED_SHEET_RATIO = 0.21;

// Thumb bar + "Tap or swipe up" hint + pinned footer: the collapsed sheet must
// stay tall enough to keep the Create Route and back buttons fully visible.
const COLLAPSED_SHEET_MIN_HEIGHT = 160;

// A drag past this distance commits to the next sheet state.
const SHEET_DRAG_THRESHOLD = 20;

/**
 * Shared map screen shell. Renderer selection happens in ./renderers:
 * MapLibre GL JS on web, the same GL JS map inside a WebView on Android.
 */
export function MapScreen() {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const drawer = useDrawer();
  const mapRef = useRef(null);
  const { width } = useWindowDimensions();
  const [basemap, setBasemap] = useState(DEFAULT_BASEMAP_ID);
  // The Street selection follows the app theme: dark style in dark mode,
  // standard OpenStreetMap layer in light mode. Satellite is unaffected.
  const effectiveBasemap = resolveEffectiveBasemapId(basemap, theme.mode);
  const { rotationEnabled } = useMapSettings();
  const [userLocation, setUserLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState('idle');
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [sheetCollapsed, setSheetCollapsedState] = useState(false);
  const [sheetFull, setSheetFullState] = useState(false);
  const [hintContentHeight, setHintContentHeight] = useState(36);
  const planner = useRoutePlanner();
  const { routeMutation } = planner;
  const sheetTranslateY = useRef(new Animated.Value(0)).current;
  const collapseProgress = useRef(new Animated.Value(0)).current;
  const sheetHeightRef = useRef(0);
  const sheetCollapsedRef = useRef(false);
  const sheetFullRef = useRef(false);
  const dragCommittedRef = useRef(false);
  const useNativeDriver = Platform.OS !== 'web';

  const resetSheet = () => {
    sheetTranslateY.setValue(0);
    collapseProgress.setValue(0);
    sheetCollapsedRef.current = false;
    sheetFullRef.current = false;
    setSheetCollapsedState(false);
    setSheetFullState(false);
  };

  const closePlanner = () => {
    setPlannerOpen(false);
    resetSheet();
  };

  // Shrinks the sheet to about 30% of its height so the map stays usable.
  const setSheetCollapsed = (collapsed) => {
    sheetCollapsedRef.current = collapsed;
    // Clear any leftover drag offset so the sheet lands exactly on the state.
    sheetTranslateY.setValue(0);
    if (collapsed) {
      sheetFullRef.current = false;
      setSheetFullState(false);
    }
    setSheetCollapsedState(collapsed);
    Animated.timing(collapseProgress, {
      toValue: collapsed ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      // Layout props can't use the native driver.
      useNativeDriver: false,
    }).start();
  };

  // Grows the sheet past its normal size to cover the whole screen.
  const setSheetFull = (full) => {
    sheetFullRef.current = full;
    setSheetFullState(full);
    sheetTranslateY.setValue(0);
    if (full) {
      sheetCollapsedRef.current = false;
      setSheetCollapsedState(false);
    }
    Animated.timing(collapseProgress, {
      toValue: full ? -1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  };

  const settleSheetTo = (progress) => {
    Animated.timing(collapseProgress, {
      toValue: progress,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  };

  const springSheetBack = () => {
    Animated.spring(sheetTranslateY, {
      toValue: 0,
      useNativeDriver,
    }).start();
  };

  const dismissSheet = () => {
    Animated.timing(sheetTranslateY, {
      toValue: sheetHeightRef.current || 400,
      duration: 150,
      useNativeDriver,
    }).start(() => {
      closePlanner();
    });
  };

  // The sheet's height is driven directly by the drag progress (no maxHeight
  // clamping against content), so the top edge follows the finger 1:1.
  const sheetHeight = collapseProgress.interpolate({
    inputRange: [-1, 0, 1],
    // Full screen, then the normal size, then collapsed.
    outputRange: [
      '100%',
      `${NORMAL_SHEET_RATIO * 100}%`,
      `${COLLAPSED_SHEET_RATIO * 100}%`,
    ],
  });

  // Visible at each settled size (closed, half, full), fading between them.
  const hintOpacity = collapseProgress.interpolate({
    inputRange: [-1, -0.5, 0, 0.5, 1],
    outputRange: [1, 0, 1, 0, 1],
    extrapolate: 'clamp',
  });

  const hintHeight = collapseProgress.interpolate({
    inputRange: [-1, -0.5, 0, 0.5, 1],
    outputRange: [
      hintContentHeight,
      hintContentHeight / 2,
      hintContentHeight,
      hintContentHeight / 2,
      hintContentHeight,
    ],
    extrapolate: 'clamp',
  });

  // Crossfade the hint copy between the three sheet sizes.
  const upHintOpacity = collapseProgress.interpolate({
    inputRange: [0.7, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const halfHintOpacity = collapseProgress.interpolate({
    inputRange: [-0.3, 0, 0.3],
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });

  const downHintOpacity = collapseProgress.interpolate({
    inputRange: [-1, -0.7],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Commits the gesture to the next sheet state as soon as the drag passes the
  // threshold; the sheet then animates the rest of the way without tracking.
  const commitSheetDrag = (dy) => {
    if (sheetCollapsedRef.current) {
      if (dy > 0) {
        dismissSheet();
      } else {
        setSheetCollapsed(false);
      }
      return;
    }

    if (sheetFullRef.current) {
      // From full screen, a downward drag goes straight to the closed state.
      if (dy > 0) {
        setSheetCollapsed(true);
      }
      return;
    }

    if (dy < 0) {
      setSheetFull(true);
    } else {
      setSheetCollapsed(true);
    }
  };

  const handleSheetDrag = (gesture) => {
    if (dragCommittedRef.current) {
      return;
    }

    if (Math.abs(gesture.dy) <= SHEET_DRAG_THRESHOLD) {
      return;
    }

    dragCommittedRef.current = true;
    commitSheetDrag(gesture.dy);
  };

  const releaseSheet = (gesture, { tapExpands = false } = {}) => {
    const committed = dragCommittedRef.current;
    dragCommittedRef.current = false;

    if (committed) {
      return;
    }

    // A tap (or a tiny wobble) does not move the sheet.
    if (Math.abs(gesture.dy) <= 8 && tapExpands) {
      if (sheetCollapsedRef.current) {
        setSheetCollapsed(false);
      } else if (!sheetFullRef.current) {
        setSheetFull(true);
      }
    }
  };

  const terminateSheetDrag = () => {
    dragCommittedRef.current = false;
    springSheetBack();
    settleSheetTo(
      sheetCollapsedRef.current ? 1 : sheetFullRef.current ? -1 : 0,
    );
  };

  // Swipe on the hint area: it stays an active drag target at every size, even
  // after the text fades out. A tap expands the collapsed sheet.
  const expandPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 8,
      onPanResponderMove: (_event, gesture) => handleSheetDrag(gesture),
      onPanResponderRelease: (_event, gesture) =>
        releaseSheet(gesture, { tapExpands: true }),
      onPanResponderTerminate: terminateSheetDrag,
    }),
  ).current;

  // Drag the thumb bar: down to dismiss or shrink, up to grow one size.
  const thumbPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        sheetCollapsedRef.current
          ? Math.abs(gesture.dy) > 8
          : sheetFullRef.current
            ? gesture.dy > 8
            : Math.abs(gesture.dy) > 8,
      onPanResponderMove: (_event, gesture) => handleSheetDrag(gesture),
      onPanResponderRelease: (_event, gesture) => releaseSheet(gesture),
      onPanResponderTerminate: terminateSheetDrag,
    }),
  ).current;

  useEffect(() => {
    if (locationStatus !== 'denied' && locationStatus !== 'unavailable') {
      return undefined;
    }

    const timer = setTimeout(() => setLocationStatus('idle'), 4000);
    return () => clearTimeout(timer);
  }, [locationStatus]);

  const handleLocate = async () => {
    if (locationStatus === 'requesting') {
      return;
    }

    setLocationStatus('requesting');

    try {
      const location = await getCurrentLocation();
      setUserLocation(location);
      setLocationStatus('granted');
    } catch (error) {
      setUserLocation(null);
      setLocationStatus(error.message === 'denied' ? 'denied' : 'unavailable');
    }
  };

  const locationMessage = LOCATION_MESSAGES[locationStatus];
  const plannerInteractive = plannerOpen && !routeMutation.isPending;

  return (
    <Screen contentContainerStyle={styles.content}>
      <View style={styles.mapArea}>
        <View style={StyleSheet.absoluteFill}>
          <MapRenderer
            ref={mapRef}
            basemap={effectiveBasemap}
            rotationEnabled={rotationEnabled}
            userLocation={userLocation}
            route={planner.route}
            routeRequested={routeMutation.isPending}
            markers={plannerOpen ? planner.markers : []}
            onMarkerDragEnd={
              plannerInteractive ? planner.handleMarkerDragEnd : undefined
            }
            onMapTap={plannerInteractive ? planner.handleMapTap : undefined}
            onMapInteraction={
              plannerOpen ? () => setSheetCollapsed(true) : undefined
            }
          />
        </View>

        <View style={styles.selector}>
          {BASEMAP_OPTIONS.map((option) => {
            const isActive = option.id === basemap;
            // The Street thumbnail previews the street style for the current
            // theme (dark street map in dark mode), regardless of which
            // basemap is currently selected.
            const previewBasemapId =
              option.id === DEFAULT_BASEMAP_ID
                ? resolveEffectiveBasemapId(DEFAULT_BASEMAP_ID, theme.mode)
                : option.id;
            const preview = basemapPreviewUrl(previewBasemapId);
            const accessibilityLabel =
              previewBasemapId === 'dark' ? 'Dark street map' : `${option.label} map`;

            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel}
                accessibilityState={{ selected: isActive }}
                onPress={() => setBasemap(option.id)}
                style={({ pressed }) => [
                  styles.option,
                  isActive && styles.optionActive,
                  pressed && styles.pressed,
                ]}
              >
                {preview ? (
                  <Image
                    source={{ uri: preview }}
                    resizeMode="cover"
                    style={styles.optionPreview}
                  />
                ) : (
                  <View style={styles.optionPreviewFallback}>
                    <MaterialCommunityIcons
                      name="weather-night"
                      size={18}
                      color={colors.textInverse}
                    />
                  </View>
                )}
                {isActive ? (
                  <View pointerEvents="none" style={styles.optionCheck}>
                    <View style={styles.optionCheckBadge}>
                      <MaterialCommunityIcons
                        name="check-bold"
                        size={12}
                        color={colors.textInverse}
                      />
                    </View>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <MapControls
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onRecenter={() => mapRef.current?.recenter()}
          onLocate={handleLocate}
          locating={locationStatus === 'requesting'}
          showZoom={width >= MOBILE_BREAKPOINT}
          onClearRoute={plannerOpen ? planner.handleClearRoute : null}
          onMenu={() => drawer.toggle()}
        />

        {locationMessage ? (
          <View pointerEvents="none" style={styles.locationNotice}>
            <Text style={[textStyles.caption, styles.locationNoticeText]}>
              {locationMessage}
            </Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: plannerOpen }}
          onPress={() => setPlannerOpen(true)}
          style={({ pressed }) => [
            styles.planToggle,
            pressed && styles.planTogglePressed,
          ]}
        >
          <Ionicons name="trail-sign-outline" size={18} color={colors.primary} />
          <Text style={styles.planToggleLabel}>Plan Route</Text>
        </Pressable>

        {plannerOpen ? (
          <Animated.View
            onLayout={(event) => {
              sheetHeightRef.current = event.nativeEvent.layout.height;
            }}
            style={[
              styles.plannerSheet,
              {
                height: sheetHeight,
                transform: [{ translateY: sheetTranslateY }],
              },
              // Keep the hint and the pinned footer fully visible when collapsed.
              { minHeight: COLLAPSED_SHEET_MIN_HEIGHT },
            ]}
          >
            <View
              accessible
              accessibilityLabel="Route planner thumb bar"
              accessibilityRole="button"
              onAccessibilityTap={closePlanner}
              style={styles.thumbBar}
              {...thumbPanResponder.panHandlers}
            >
              <View style={styles.thumbBarHandle} />
            </View>

            <Animated.View
              accessible
              accessibilityLabel={
                sheetFull
                  ? 'Swipe down for map'
                  : sheetCollapsed
                    ? 'Tap or swipe up'
                    : 'Swipe up for full screen'
              }
              accessibilityRole="button"
              onAccessibilityTap={() => {
                if (sheetFull) {
                  setSheetFull(false);
                } else if (sheetCollapsed) {
                  setSheetCollapsed(false);
                } else {
                  setSheetFull(true);
                }
              }}
              style={[
                styles.collapsedHint,
                { opacity: hintOpacity, height: hintHeight },
              ]}
              {...expandPanResponder.panHandlers}
            >
              <View
                onLayout={(event) =>
                  setHintContentHeight(event.nativeEvent.layout.height)
                }
                style={styles.collapsedHintInner}
              >
                <Animated.Text
                  numberOfLines={1}
                  style={[styles.collapseHint, { opacity: halfHintOpacity }]}
                >
                  Swipe up for full screen
                </Animated.Text>
                <Animated.Text
                  numberOfLines={1}
                  style={[
                    styles.collapseHint,
                    styles.collapseHintOverlay,
                    { opacity: upHintOpacity },
                  ]}
                >
                  Tap or swipe up
                </Animated.Text>
                <Animated.Text
                  numberOfLines={1}
                  style={[
                    styles.collapseHint,
                    styles.collapseHintOverlay,
                    { opacity: downHintOpacity },
                  ]}
                >
                  Swipe down for map
                </Animated.Text>
              </View>
            </Animated.View>

            {/* Always mounted so the sheet can grow with the finger mid-drag. */}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={styles.plannerScroll}
              contentContainerStyle={styles.plannerContent}
            >
              <RoutePlannerFields planner={planner} />
              <RoutePlannerFeedback planner={planner} />
            </ScrollView>

            <View style={styles.plannerFooter}>
              <View style={styles.footerSummary}>
                <Text numberOfLines={1} style={styles.footerStopText}>
                  {planner.startingLocation?.name ?? 'Start'}
                </Text>
                <Ionicons name="arrow-forward" size={14} color={colors.textMuted} />
                <Text
                  numberOfLines={1}
                  style={[styles.footerStopText, styles.footerStopEnd]}
                >
                  {planner.destinationLocation?.name ?? 'End'}
                </Text>
              </View>

              <RoutePlannerCreateButton planner={planner} />
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Screen>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    content: {
    padding: 0,
  },
  mapArea: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: colors.surfaceInset,
  },
  selector: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  option: {
    width: BASEMAP_SLOT_WIDTH,
    height: BASEMAP_SLOT_HEIGHT,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The active slot carries its own highlight background (instead of a
  // separately positioned indicator view, which misaligned in release builds).
  optionActive: {
    backgroundColor: colors.surfaceInset,
  },
  optionPreview: {
    width: BASEMAP_THUMB_SIZE,
    height: BASEMAP_THUMB_SIZE,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  optionPreviewFallback: {
    width: BASEMAP_THUMB_SIZE,
    height: BASEMAP_THUMB_SIZE,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.surface,
    backgroundColor: '#141414',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCheck: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCheckBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  locationNotice: {
    position: 'absolute',
    left: spacing.md,
    top: 96,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  locationNoticeText: {
    color: colors.textMuted,
  },
  planToggle: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    minHeight: 48,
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
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  pressed: {
    opacity: 0.8,
  },
  plannerSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  thumbBar: {
    alignItems: 'center',
    paddingTop: spacing.sm + 3,
    paddingBottom: spacing.sm,
  },
  thumbBarHandle: {
    width: 44,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.textMuted,
  },
  collapseHint: {
    textAlign: 'center',
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  collapseHintOverlay: {
    position: 'absolute',
    top: spacing.xs,
    left: 0,
    right: 0,
  },
  collapsedHint: {
    alignItems: 'center',
    overflow: 'hidden',
  },
  collapsedHintInner: {
    alignItems: 'center',
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  plannerScroll: {
    flexShrink: 1,
  },
  plannerContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  plannerFooter: {
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.surface,
  },
  footerSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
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
