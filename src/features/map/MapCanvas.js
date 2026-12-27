import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '../../components';
import { useMapSettings } from '../../providers/MapSettingsProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';
import { MapControls } from './MapControls';
import { DEFAULT_BASEMAP_ID, resolveEffectiveBasemapId } from './mapConfig';
import { MapRenderer } from './renderers/MapRenderer';

/**
 * Full-screen map canvas shared by the Map tab and the journey map:
 * - one AppHeader over the map,
 * - one controls stack below the header (basemap picker, plus fit/today/clear
 *   when the screen provides them),
 * - an overlay layer for screen-specific content (planner sheet, state cards).
 *
 * The map itself is provided by ./renderers: MapLibre GL JS on web, the same
 * map inside a WebView on Android.
 */
export function MapCanvas({
  mapRef,
  mapProps,
  onBack,
  headerActions,
  fitBounds = null,
  centerTodayBounds = null,
  onClearRoute = null,
  showControls = true,
  children,
  style,
}) {
  const { theme } = useTheme();
  const styles = useResponsiveThemedStyles(createStyles);
  const { rotationEnabled } = useMapSettings();
  const internalRef = useRef(null);
  const resolvedRef = mapRef ?? internalRef;
  const [headerHeight, setHeaderHeight] = useState(0);
  const [basemap, setBasemap] = useState(DEFAULT_BASEMAP_ID);
  const effectiveBasemap = resolveEffectiveBasemapId(basemap, theme.mode);

  return (
    <SafeAreaView
      style={[styles.screen, style]}
      edges={['top', 'left', 'right']}
    >
      <View style={styles.body}>
        <View style={StyleSheet.absoluteFill}>
          <MapRenderer
            ref={resolvedRef}
            basemap={effectiveBasemap}
            rotationEnabled={rotationEnabled}
            {...mapProps}
          />
        </View>

        <View
          pointerEvents="box-none"
          onLayout={(event) =>
            setHeaderHeight(event.nativeEvent.layout.height)
          }
          style={styles.headerWrap}
        >
          <AppHeader onBack={onBack} actions={headerActions} />
        </View>

        {showControls ? (
          <View
            pointerEvents="box-none"
            style={[styles.mapChrome, { top: headerHeight }]}
          >
            <MapControls
              basemap={basemap}
              onBasemapChange={setBasemap}
              onFitRoute={
                fitBounds
                  ? () => resolvedRef.current?.recenter(fitBounds)
                  : null
              }
              onCenterToday={
                centerTodayBounds
                  ? () => resolvedRef.current?.recenter(centerTodayBounds)
                  : null
              }
              onClearRoute={onClearRoute}
            />
          </View>
        ) : null}

        {children}
      </View>
    </SafeAreaView>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    body: {
      flex: 1,
    },
    headerWrap: {
      paddingHorizontal: responsive.gutter,
      paddingVertical: responsive.screenVerticalPadding,
      zIndex: 2,
    },
    mapChrome: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 1,
    },
  });
