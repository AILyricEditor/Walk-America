import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { colors, fontSizes, fontWeights, radii, spacing, textStyles } from '../../theme';
import { MapControls } from './MapControls';
import { getCurrentLocation } from './location';
import { BASEMAP_OPTIONS, DEFAULT_BASEMAP_ID } from './mapConfig';
import { MapRenderer } from './renderers/MapRenderer';

const LOCATION_MESSAGES = {
  denied: 'Location permission denied',
  unavailable: 'Location unavailable',
};

/**
 * Shared map screen shell. Renderer selection happens in ./renderers:
 * MapLibre GL JS on web, the same GL JS map inside a WebView on Android.
 */
export function MapScreen() {
  const mapRef = useRef(null);
  const [basemap, setBasemap] = useState(DEFAULT_BASEMAP_ID);
  const [userLocation, setUserLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState('idle');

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

  return (
    <Screen
      title="Map"
      description="Planned route from San Francisco, CA to New York City, NY."
    >
      <View style={styles.mapContainer}>
        <MapRenderer ref={mapRef} basemap={basemap} userLocation={userLocation} />

        <View style={styles.selector}>
          {BASEMAP_OPTIONS.map((option) => {
            const isActive = option.id === basemap;

            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                onPress={() => setBasemap(option.id)}
                style={[styles.option, isActive && styles.optionActive]}
              >
                <Text
                  style={[styles.optionLabel, isActive && styles.optionLabelActive]}
                >
                  {option.label}
                </Text>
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
        />

        {locationMessage ? (
          <View pointerEvents="none" style={styles.locationNotice}>
            <Text style={[textStyles.caption, styles.locationNoticeText]}>
              {locationMessage}
            </Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    flex: 1,
    marginTop: spacing.md,
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  selector: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    gap: 2,
    padding: 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  option: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  optionActive: {
    backgroundColor: colors.primary,
  },
  optionLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.textMuted,
  },
  optionLabelActive: {
    color: colors.textInverse,
  },
  locationNotice: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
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
});
