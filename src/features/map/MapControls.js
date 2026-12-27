import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Fragment, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Skeleton } from '../../components/ui/skeleton';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { BASEMAP_OPTIONS, basemapPreviewUrl } from './mapConfig';

const OPEN_SPRING = { stiffness: 380, damping: 30, mass: 0.9 };
const CLOSE_TIMING = { duration: 140 };

function ControlButton({
  icon,
  label,
  onPress,
  active = false,
  tone = 'primary',
  Icon = Ionicons,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const responsive = useResponsive();
  const iconColor = active
    ? colors.primaryHighlight
    : tone === 'error'
      ? colors.error
      : colors.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          width: responsive.touchTarget,
          height: responsive.touchTarget,
        },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={20} color={iconColor} />
    </Pressable>
  );
}

/** Map-style thumbnail that shimmers until its tile image has loaded. */
function BasemapPreview({ uri, styles, colors }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return (
      <View
        style={[
          styles.basemapPreview,
          styles.basemapPreviewFallback,
          { backgroundColor: colors.surfaceInset },
        ]}
      >
        <Ionicons name="map-outline" size={20} color={colors.textMuted} />
      </View>
    );
  }

  return (
    <View style={styles.basemapPreviewFrame}>
      {loaded ? null : (
        <Skeleton
          width="100%"
          height="100%"
          radius={4}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Image
        source={{ uri }}
        resizeMode="cover"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        style={[styles.basemapPreview, loaded ? null : styles.basemapPreviewHidden]}
      />
    </View>
  );
}

export function MapControls({
  onRecenter,
  onLocate,
  locating = false,
  basemap = null,
  onBasemapChange = null,
  onFitRoute = null,
  onCenterToday = null,
  onClearRoute = null,
  onMenu = null,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const responsive = useResponsive();
  const reduceMotion = useReduceMotion();
  const [basemapMenuOpen, setBasemapMenuOpen] = useState(false);
  const [basemapMenuMounted, setBasemapMenuMounted] = useState(false);
  const basemapProgress = useSharedValue(0);

  // Keep the menu mounted while it animates out, then unmount it.
  useEffect(() => {
    if (basemapMenuOpen) {
      setBasemapMenuMounted(true);
      basemapProgress.value = reduceMotion
        ? withTiming(1, { duration: 120 })
        : withSpring(1, OPEN_SPRING);
      return;
    }

    if (!basemapMenuMounted) {
      return;
    }

    basemapProgress.value = withTiming(0, CLOSE_TIMING, (finished) => {
      if (finished) {
        scheduleOnRN(setBasemapMenuMounted, false);
      }
    });
  }, [basemapMenuMounted, basemapMenuOpen, basemapProgress, reduceMotion]);

  const basemapMenuStyle = useAnimatedStyle(() => ({
    opacity: Math.min(basemapProgress.value * 1.5, 1),
    transform: [{ scale: 0.94 + 0.06 * basemapProgress.value }],
  }));

  const basemapBackdropStyle = useAnimatedStyle(() => ({
    opacity: basemapProgress.value,
  }));

  const controls = [];

  if (onBasemapChange) {
    controls.push({
      key: 'basemap',
      node: (
        <ControlButton
          icon="layers-outline"
          label="Choose map style"
          onPress={() => setBasemapMenuOpen((open) => !open)}
          active={basemapMenuOpen}
        />
      ),
    });
  }

  if (onMenu) {
    controls.push({
      key: 'menu',
      node: (
        <ControlButton
          icon="menu"
          label="Open navigation menu"
          onPress={onMenu}
        />
      ),
    });
  }

  if (onRecenter) {
    controls.push({
      key: 'recenter',
      node: (
        <ControlButton
          icon="navigate-outline"
          label="Recenter map"
          onPress={onRecenter}
        />
      ),
    });
  }

  if (onFitRoute) {
    controls.push({
      key: 'fit-route',
      node: (
        <ControlButton
          icon="scan-outline"
          label="Fit whole route"
          onPress={onFitRoute}
        />
      ),
    });
  }

  if (onCenterToday) {
    controls.push({
      key: 'center-today',
      node: (
        <ControlButton
          icon="today-outline"
          label="Center today's route"
          onPress={onCenterToday}
        />
      ),
    });
  }

  if (onLocate) {
    controls.push({
      key: 'locate',
      node: (
        <ControlButton
          icon={locating ? 'locate' : 'locate-outline'}
          label="Show my location"
          onPress={onLocate}
          active={locating}
        />
      ),
    });
  }

  if (onClearRoute) {
    controls.push({
      key: 'clear-route',
      node: (
        <ControlButton
          Icon={MaterialCommunityIcons}
          icon="delete-restore"
          label="Clear route points"
          onPress={onClearRoute}
          tone="error"
        />
      ),
    });
  }

  return (
    <View
      style={[
        styles.container,
        { top: responsive.gutter, right: responsive.gutter },
        basemapMenuMounted && styles.containerOpen,
      ]}
    >
      {controls.map((control, index) => (
        <Fragment key={control.key}>
          {index > 0 ? <View style={styles.divider} /> : null}
          {control.node}
        </Fragment>
      ))}

      {basemapMenuMounted ? (
        <>
          <Animated.View
            pointerEvents={basemapMenuOpen ? 'auto' : 'none'}
            style={[styles.basemapBackdrop, basemapBackdropStyle]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close map style menu"
              onPress={() => setBasemapMenuOpen(false)}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View
            pointerEvents={basemapMenuOpen ? 'auto' : 'none'}
            style={[
              styles.basemapMenu,
              { backgroundColor: colors.surface, borderColor: colors.border },
              basemapMenuStyle,
            ]}
          >
            {BASEMAP_OPTIONS.map((option) => {
              const preview = basemapPreviewUrl(option.id);
              const selected = basemap === option.id;

              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${option.label} map`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onBasemapChange(option.id);
                    setBasemapMenuOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.basemapItem,
                    selected && { backgroundColor: colors.surfaceInset },
                    pressed && styles.pressed,
                  ]}
                >
                  <BasemapPreview
                    uri={preview}
                    styles={styles}
                    colors={colors}
                  />
                  <Text style={[styles.basemapLabel, { color: colors.text }]}>
                    {option.label}
                  </Text>
                  {selected ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color={colors.primary}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    container: {
      position: 'absolute',
      top: spacing.md,
      right: spacing.md,
      overflow: 'hidden',
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      // Matches the header's menu/back pill.
      boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.5)',
    },
    containerOpen: {
      overflow: 'visible',
    },
    button: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      backgroundColor: colors.surfaceInset,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
    },
    basemapBackdrop: {
      position: 'absolute',
      top: -2000,
      bottom: -2000,
      left: -2000,
      right: -2000,
      zIndex: 1,
    },
    basemapMenu: {
      position: 'absolute',
      top: 0,
      right: responsive.touchTarget + 8,
      zIndex: 2,
      width: 210,
      gap: 4,
      padding: 6,
      borderRadius: radii.md,
      borderWidth: 1,
      transformOrigin: 'right top',
    },
    basemapItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      padding: 6,
      borderRadius: radii.sm,
    },
    basemapPreviewFrame: {
      width: 56,
      height: 40,
    },
    basemapPreview: {
      width: 56,
      height: 40,
      borderRadius: 4,
    },
    basemapPreviewHidden: {
      opacity: 0,
    },
    basemapPreviewFallback: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    basemapLabel: {
      flex: 1,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
    },
  });
