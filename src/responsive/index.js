import {
  createContext,
  useContext,
  useMemo,
} from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { FRProvider, useRM } from 'react-native-full-responsive';

/**
 * Central responsive system for Walk the World.
 *
 * Everything responsive in the app goes through this module:
 * - width breakpoints and orientation come from useWindowDimensions()
 * - fluid sizes come from react-native-full-responsive (FRProvider / useRM)
 * - layout decisions (content widths, gutters, grid columns) live here too
 *
 * Do not add a second breakpoint or scaling system elsewhere.
 */

/** Window-width breakpoints, in density-independent pixels. */
export const BREAKPOINTS = Object.freeze({
  compact: 0,
  standard: 360,
  expanded: 430,
  tablet: 600,
  largeTablet: 900,
});

export const BREAKPOINT_NAMES = Object.freeze([
  'compact',
  'standard',
  'expanded',
  'tablet',
  'largeTablet',
]);

/**
 * Base widths handed to react-native-full-responsive. They mirror the width
 * at which each layout is designed, so `rs(16)` is ~16 on every class instead
 * of growing without limit on tablets.
 */
export const FR_BASES = Object.freeze({
  xs: 320,
  sm: 390,
  md: 430,
  lg: 600,
  xl: 900,
  '2xl': 1024,
});

const FR_TYPE_BY_BREAKPOINT = {
  compact: 'xs',
  standard: 'sm',
  expanded: 'md',
  tablet: 'lg',
  largeTablet: 'xl',
};

/** Screen gutters per breakpoint. */
const GUTTERS = {
  compact: 16,
  standard: 16,
  expanded: 20,
  tablet: 24,
  largeTablet: 32,
};

/** Maximum readable content width per breakpoint (before gutters). */
const CONTENT_WIDTHS = {
  compact: Infinity,
  standard: Infinity,
  expanded: 560,
  tablet: 700,
  largeTablet: 780,
};

export function breakpointForWidth(width) {
  if (!(width >= BREAKPOINTS.standard)) {
    return 'compact';
  }
  if (width < BREAKPOINTS.expanded) {
    return 'standard';
  }
  if (width < BREAKPOINTS.tablet) {
    return 'expanded';
  }
  if (width < BREAKPOINTS.largeTablet) {
    return 'tablet';
  }
  return 'largeTablet';
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function buildResponsiveValue({
  width,
  height,
  fontScale,
  breakpoint,
  rs,
  rw,
  rh,
}) {
  const gutter = GUTTERS[breakpoint];
  const contentWidth = Math.max(
    0,
    Math.min(CONTENT_WIDTHS[breakpoint], width - gutter * 2),
  );
  const isCompact = breakpoint === 'compact';
  const isStandard = breakpoint === 'standard';
  const isExpanded = breakpoint === 'expanded';
  const isTablet = breakpoint === 'tablet';
  const isLargeTablet = breakpoint === 'largeTablet';
  const isTabletUp = isTablet || isLargeTablet;
  const isPhone = isCompact || isStandard || isExpanded;
  const isLandscape = width > height;

  // Fluid sizing is deliberately clamped: tablets should get more breathing
  // room, not phone text blown up 2x.
  const scale = (size) => {
    if (typeof size !== 'number') {
      return size;
    }
    return Math.round(clamp(rs(size), size, size * 1.12) * 100) / 100;
  };

  const font = (size) => {
    if (typeof size !== 'number') {
      return size;
    }
    // Never shrink below the design size: Android font scaling handles
    // accessibility on top of this.
    return Math.max(11, Math.round(clamp(rs(size), size, size * 1.1)));
  };

  const space = (size) => {
    if (typeof size !== 'number') {
      return size;
    }
    if (size <= 2) {
      return size;
    }
    return Math.round(clamp(rs(size), size, size * 1.12));
  };

  const pick = (values) => {
    if (!values || typeof values !== 'object') {
      return values;
    }
    return (
      values[breakpoint] ??
      values.default ??
      values.standard ??
      values.compact
    );
  };

  const columnsFor = (counts = {}) => {
    if (typeof counts === 'number') {
      return counts;
    }
    return (
      counts[breakpoint] ??
      counts.default ??
      (isTabletUp ? 2 : 1)
    );
  };

  return {
    width,
    height,
    fontScale,
    breakpoint,
    orientation: isLandscape ? 'landscape' : 'portrait',
    isLandscape,
    isPortrait: !isLandscape,
    isCompact,
    isStandard,
    isExpanded,
    isTablet,
    isLargeTablet,
    isTabletUp,
    isPhone,
    atLeast: (minWidth) => width >= minWidth,
    gutter,
    contentWidth,
    contentMaxWidth: contentWidth + gutter * 2,
    // Shared top/bottom screen padding so AppHeader sits at the same height
    // on every page, whether it uses <Screen> or a custom shell.
    screenVerticalPadding: isLandscape ? 16 : 24,
    sectionGap: isTabletUp ? 32 : isExpanded ? 28 : 24,
    cardGap: isTabletUp ? 16 : 12,
    cardPadding: isTabletUp ? 20 : 16,
    formWidth: Math.min(460, contentWidth),
    sheetWidth: Math.min(560, width - gutter * 2),
    dialogWidth: Math.min(480, width - gutter * 2),
    mapPanelWidth: Math.min(400, Math.max(300, Math.round(width * 0.36))),
    touchTarget: isCompact ? 44 : 48,
    gridColumns: isLargeTablet ? 4 : 2,
    cardColumns: isTabletUp ? 2 : 1,
    statColumns: isCompact ? 2 : isTabletUp ? 4 : 3,
    contentColumns: isTabletUp ? 2 : 1,
    scale,
    font,
    space,
    rw,
    rh,
    pick,
    columnsFor,
  };
}

const ResponsiveContext = createContext(null);

function ResponsiveContextProvider({
  width,
  height,
  fontScale,
  breakpoint,
  children,
}) {
  const { rs, rw, rh } = useRM();

  const value = useMemo(
    () =>
      buildResponsiveValue({
        width,
        height,
        fontScale,
        breakpoint,
        rs,
        rw,
        rh,
      }),
    [width, height, fontScale, breakpoint, rs, rw, rh],
  );

  return (
    <ResponsiveContext.Provider value={value}>
      {children}
    </ResponsiveContext.Provider>
  );
}

/**
 * Wraps the app in FRProvider (configured for the current breakpoint) and
 * exposes the centralized responsive values through useResponsive().
 */
export function ResponsiveProvider({ children }) {
  const { width, height, fontScale } = useWindowDimensions();
  const breakpoint = breakpointForWidth(width);
  const type = FR_TYPE_BY_BREAKPOINT[breakpoint];

  return (
    <FRProvider type={type} bases={FR_BASES}>
      <ResponsiveContextProvider
        width={width}
        height={height}
        fontScale={fontScale}
        breakpoint={breakpoint}
      >
        {children}
      </ResponsiveContextProvider>
    </FRProvider>
  );
}

export function useResponsive() {
  const value = useContext(ResponsiveContext);

  if (!value) {
    throw new Error('useResponsive must be used inside ResponsiveProvider.');
  }

  return value;
}

/** Creates a responsive stylesheet; the factory receives useResponsive(). */
export function useResponsiveStyle(factory) {
  const responsive = useResponsive();
  return useMemo(() => StyleSheet.create(factory(responsive)), [factory, responsive]);
}

/**
 * Centers children in the app's readable content column and applies the
 * current screen gutter. Useful for screens that manage their own SafeAreaView.
 */
export function ContentColumn({ children, style, maxWidth, gutter = true }) {
  const responsive = useResponsive();
  const limit = maxWidth ?? responsive.contentMaxWidth;

  return (
    <View
      style={[
        styles.column,
        {
          maxWidth: limit,
          paddingHorizontal: gutter ? responsive.gutter : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    alignSelf: 'center',
  },
});
