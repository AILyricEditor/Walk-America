import { useCanGoBack, useRoute } from 'expo-router';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useReduceMotion } from '../hooks/useReduceMotion';
import {
  ROUTE_CATEGORY,
  findPreviousRouteEntry,
  findRoutePathByKey,
  getFallbackBackPath,
  getRouteCategory,
  resolveBackTarget,
} from '../lib/routeIdentity';
import { useRouteTransition } from '../providers/RouteTransitionProvider';
import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';
import { radii } from '../theme';
import { DrawerMenuButton } from './AppDrawer';
import { HeaderBackButton } from './HeaderBackButton';

const BACK_ENTER_MS = 250;
const BACK_EXIT_MS = 260;
const BACK_COLLAPSE_MS = 160;
const BACK_ENTER_SLIDE_PX = 10;
const BACK_EXIT_SLIDE_PX = 12;
const BACK_EXIT_SCALE = 0.94;

const EMPTY_ROUTE_ENTRIES = [];

/** Two-line menu glyph supplied by the design reference. */
function MenuGlyph({ size, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8H20"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Path
        d="M4 16H14.67"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Back arrow glyph supplied by the design reference. */
function BackGlyph({ size, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19.5 12H7.5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12.5 17L7.5 12L12.5 7"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Single capsule that groups the contextual back button with the persistent
 * drawer menu. The back button only appears when the screen has a previous
 * destination and the caller supplies a handler; the menu always opens the
 * existing app drawer.
 *
 * The animation follows route categories, not component mounts:
 * - entering a secondary page from a root page animates the back button in,
 * - leaving a secondary page for a root page animates it out,
 * - moving between pages of the same category never replays an animation.
 *
 * Entry animates width, opacity and slide together. Exit fades/slides/shrinks
 * the back content first and only then collapses the reserved space, so the
 * exit is visible instead of disappearing into the layout change. Every run is
 * tokenized so an interrupted animation can never complete a stale callback.
 */
function HeaderNavPillInner({
  onBack,
  beforeBack,
  style,
  backLabel,
  menuLabel,
  iconSize,
  showMenu = true,
}, ref) {
  const { theme } = useTheme();
  const { colors } = theme;
  const responsive = useResponsive();
  const reduceMotion = useReduceMotion();
  const canGoBack = useCanGoBack();
  const route = useRoute();
  const routeKey = route?.key ?? null;
  const transition = useRouteTransition();
  const entries = transition?.entries ?? EMPTY_ROUTE_ENTRIES;
  const rootState = transition?.rootState;
  const currentEntry = transition?.currentEntry ?? null;

  const applyBack = typeof onBack === 'function';
  const size = iconSize ?? (responsive.isCompact ? 22 : 24);
  const buttonSize = responsive.touchTarget;
  const iconColor = colors.text;

  // Resolve this header's own route from the navigation tree. A header can be
  // mounted on a screen that is no longer focused, so its path must not be
  // inferred from the currently focused entry.
  const ownPath =
    findRoutePathByKey(rootState, routeKey) ?? currentEntry?.path ?? null;
  const routeCategory = getRouteCategory(ownPath);
  const isFocused = Boolean(routeKey) && currentEntry?.routeKey === routeKey;
  const previousEntry = findPreviousRouteEntry(entries, routeKey);

  // A reload lands directly on a secondary page with no back target. Keep the
  // button available there by falling back to the nearest root page.
  const fallbackBackPath = getFallbackBackPath(ownPath);
  const showBack = applyBack && (canGoBack || Boolean(fallbackBackPath));

  // Only the initial frame needs a prediction; later transitions are driven
  // by focus changes in the effect below.
  const initialEntrance =
    showBack &&
    isFocused &&
    routeCategory === ROUTE_CATEGORY.SECONDARY &&
    getRouteCategory(previousEntry?.path) === ROUTE_CATEGORY.ROOT;
  const startVisible = showBack && (!initialEntrance || reduceMotion);

  // Width/divider space, content fade, and the exit-only scale/slide.
  const layout = useRef(new Animated.Value(startVisible ? 1 : 0)).current;
  const content = useRef(new Animated.Value(startVisible ? 1 : 0)).current;
  const exitScale = useRef(new Animated.Value(0)).current;
  const animationToken = useRef(0);
  const exitInFlight = useRef(false);
  const exitCompletionRef = useRef(null);
  const previousVisible = useRef(false);
  const previousReduceMotion = useRef(reduceMotion);
  const [backRendered, setBackRendered] = useState(showBack);
  const backRenderedRef = useRef(showBack);
  backRenderedRef.current = backRendered;

  // Latest navigation facts for animation callbacks that run later. A
  // callback must never navigate after the user has already moved elsewhere.
  const currentEntryRef = useRef(currentEntry);
  const rootStateRef = useRef(rootState);
  const showBackRef = useRef(showBack);
  const ownPathRef = useRef(ownPath);
  currentEntryRef.current = currentEntry;
  rootStateRef.current = rootState;
  showBackRef.current = showBack;
  ownPathRef.current = ownPath;

  const stopAnimations = useCallback(() => {
    layout.stopAnimation();
    content.stopAnimation();
    exitScale.stopAnimation();
  }, [content, exitScale, layout]);

  const showBackContent = useCallback(
    (animate) => {
      const token = animationToken.current + 1;
      animationToken.current = token;
      exitInFlight.current = false;
      exitCompletionRef.current = null;
      stopAnimations();
      exitScale.setValue(0);
      setBackRendered(true);
      backRenderedRef.current = true;

      if (!animate) {
        layout.setValue(1);
        content.setValue(1);
        return;
      }

      // An entrance always starts from the hidden state. The pill can be
      // mounted but covered while another secondary page is focused, so its
      // values may already be visible even though this is a real entrance.
      layout.setValue(0);
      content.setValue(0);

      Animated.parallel([
        Animated.timing(layout, {
          toValue: 1,
          duration: BACK_ENTER_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(content, {
          toValue: 1,
          duration: BACK_ENTER_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]).start(({ finished }) => {
        if (!finished || token !== animationToken.current) {
          return;
        }

        layout.setValue(1);
        content.setValue(1);
      });
    },
    [content, exitScale, layout, stopAnimations],
  );

  const hideBackContent = useCallback(() => {
    animationToken.current += 1;
    exitInFlight.current = false;
    exitCompletionRef.current = null;
    stopAnimations();
    layout.setValue(0);
    content.setValue(0);
    exitScale.setValue(0);
    setBackRendered(false);
    backRenderedRef.current = false;
  }, [content, exitScale, layout, stopAnimations]);

  const playExit = useCallback((onComplete) => {
    if (onComplete) {
      exitCompletionRef.current = onComplete;
    }

    if (exitInFlight.current) {
      // A run is already animating; its completion will pick this up.
      return;
    }

    if (!backRenderedRef.current) {
      layout.setValue(0);
      content.setValue(0);
      exitScale.setValue(0);
      const completion = exitCompletionRef.current;
      exitCompletionRef.current = null;
      completion?.();
      return;
    }

    const token = animationToken.current + 1;
    animationToken.current = token;
    exitInFlight.current = true;
    stopAnimations();

    Animated.parallel([
      Animated.timing(content, {
        toValue: 0,
        duration: BACK_EXIT_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(exitScale, {
        toValue: 1,
        duration: BACK_EXIT_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start(({ finished }) => {
      if (!finished || token !== animationToken.current) {
        if (token === animationToken.current) {
          exitInFlight.current = false;
        }
        return;
      }

      // The back content has exited; now remove its reserved space.
      Animated.timing(layout, {
        toValue: 0,
        duration: BACK_COLLAPSE_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }).start(({ finished: collapsed }) => {
        if (token !== animationToken.current) {
          return;
        }

        exitInFlight.current = false;

        if (!collapsed) {
          return;
        }

        setBackRendered(false);
        backRenderedRef.current = false;
        exitScale.setValue(0);

        const completion = exitCompletionRef.current;
        exitCompletionRef.current = null;
        completion?.();
      });
    });
  }, [content, exitScale, layout, stopAnimations]);

  /**
   * Back presses leave the secondary experience through the button itself.
   * Waiting for the exit here is what makes it visible: the screen would
   * otherwise unmount (with its header) the moment navigation starts.
   *
   * Navigation itself belongs to the screen's back handler (useSectionBack),
   * which owns the root/secondary fallback rules. This component only decides
   * whether the exit animation should run first.
   *
   * beforeBack() may return false to cancel the back action (e.g. to show a
   * confirmation dialog) without starting the exit animation.
   */
  const handleBackPress = useCallback(() => {
    if (beforeBack?.() === false) {
      return;
    }

    const { targetCategory } = resolveBackTarget(
      rootStateRef.current,
      ownPathRef.current,
    );
    const shouldAnimateExit =
      routeCategory === ROUTE_CATEGORY.SECONDARY &&
      targetCategory === ROUTE_CATEGORY.ROOT;

    if (!shouldAnimateExit || reduceMotion) {
      onBack?.();
      return;
    }

    playExit(() => {
      // Navigation may have moved elsewhere while the exit was running.
      // Only follow through when this header is still the focused route.
      if (currentEntryRef.current?.routeKey !== routeKey) {
        return;
      }

      const nextTarget = resolveBackTarget(
        rootStateRef.current,
        ownPathRef.current,
      );

      if (nextTarget.targetCategory === ROUTE_CATEGORY.ROOT) {
        if (showBackRef.current) {
          onBack?.();
        }
        return;
      }

      showBackContent(false);
    });
  }, [beforeBack, onBack, playExit, reduceMotion, routeCategory, routeKey, showBackContent]);

  useImperativeHandle(ref, () => ({
    pressBack: handleBackPress,
  }), [handleBackPress]);

  useEffect(() => {
    return () => {
      animationToken.current += 1;
      exitInFlight.current = false;
      exitCompletionRef.current = null;
      layout.stopAnimation();
      content.stopAnimation();
      exitScale.stopAnimation();
    };
  }, [content, exitScale, layout]);

  useEffect(() => {
    const visibleNow = showBack && isFocused;
    const visibilityChanged = previousVisible.current !== visibleNow;
    const reduceMotionEnabled = reduceMotion && !previousReduceMotion.current;

    previousVisible.current = visibleNow;
    previousReduceMotion.current = reduceMotion;

    if (reduceMotionEnabled) {
      animationToken.current += 1;
      exitInFlight.current = false;
      exitCompletionRef.current = null;
      stopAnimations();

      if (showBack) {
        layout.setValue(1);
        content.setValue(1);
        exitScale.setValue(0);
        setBackRendered(true);
        backRenderedRef.current = true;
      } else {
        layout.setValue(0);
        content.setValue(0);
        exitScale.setValue(0);
        setBackRendered(false);
        backRenderedRef.current = false;
      }
      return;
    }

    if (!visibilityChanged) {
      return;
    }

    if (visibleNow) {
      const previousCategory = getRouteCategory(previousEntry?.path);
      const enteringFromRoot =
        routeCategory === ROUTE_CATEGORY.SECONDARY &&
        previousCategory === ROUTE_CATEGORY.ROOT;

      showBackContent(enteringFromRoot && !reduceMotion);
      return;
    }

    const destinationCategory =
      currentEntry?.routeKey === routeKey
        ? resolveBackTarget(rootState, ownPath).targetCategory
        : getRouteCategory(currentEntry?.path);
    const leavingForRoot =
      routeCategory === ROUTE_CATEGORY.SECONDARY &&
      destinationCategory === ROUTE_CATEGORY.ROOT;

    if (leavingForRoot && !reduceMotion) {
      playExit();
      return;
    }

    // Losing focus to another secondary page must keep the button intact; it
    // will be needed again when the user comes back. In every other case the
    // button is gone for good, so hide it without replaying an exit.
    if (!showBack || destinationCategory === ROUTE_CATEGORY.ROOT) {
      hideBackContent();
    }
  }, [
    content,
    currentEntry,
    exitScale,
    hideBackContent,
    isFocused,
    layout,
    ownPath,
    playExit,
    previousEntry,
    reduceMotion,
    rootState,
    routeCategory,
    routeKey,
    showBack,
    showBackContent,
    stopAnimations,
  ]);

  const backWidth = layout.interpolate({
    inputRange: [0, 1],
    outputRange: [0, buttonSize],
  });
  const dividerWidth = layout.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const backTranslateX = Animated.add(
    content.interpolate({
      inputRange: [0, 1],
      outputRange: [-BACK_ENTER_SLIDE_PX, 0],
    }),
    exitScale.interpolate({
      inputRange: [0, 1],
      outputRange: [0, -(BACK_EXIT_SLIDE_PX - BACK_ENTER_SLIDE_PX)],
    }),
  );
  const backScale = exitScale.interpolate({
    inputRange: [0, 1],
    outputRange: [1, BACK_EXIT_SCALE],
  });

  return (
    <View
      style={[
        styles.pill,
        {
          height: buttonSize,
          borderRadius: radii.pill,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {backRendered ? (
        <>
          <Animated.View
            pointerEvents={showBack ? 'auto' : 'none'}
            accessibilityElementsHidden={!showBack}
            importantForAccessibility={
              showBack ? 'auto' : 'no-hide-descendants'
            }
            style={[styles.backSlot, { width: backWidth }]}
          >
            <Animated.View
              style={[
                styles.backContent,
                {
                  opacity: content,
                  transform: [
                    { translateX: backTranslateX },
                    { scale: backScale },
                  ],
                },
              ]}
            >
              <HeaderBackButton
                onPress={handleBackPress}
                size={size}
                label={backLabel}
                hitSlop={0}
                color={iconColor}
                iconElement={<BackGlyph size={size} color={iconColor} />}
                disabled={!showBack}
                style={[
                  styles.button,
                  { width: buttonSize, height: buttonSize },
                ]}
              />
            </Animated.View>
          </Animated.View>

          {showMenu ? (
            <Animated.View
              style={[
                styles.divider,
                {
                  width: dividerWidth,
                  height: Math.round(buttonSize * 0.4),
                  backgroundColor: colors.border,
                  opacity: content,
                },
              ]}
            />
          ) : null}
        </>
      ) : null}

      {showMenu ? (
        <DrawerMenuButton
          size={size}
          label={menuLabel}
          hitSlop={0}
          color={iconColor}
          iconElement={<MenuGlyph size={size} color={iconColor} />}
          style={[
            styles.button,
            {
              width: buttonSize,
              height: buttonSize,
              borderRadius: radii.pill,
              backgroundColor: 'transparent',
              borderWidth: 0,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

export const HeaderNavPill = forwardRef(HeaderNavPillInner);

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.5)',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backSlot: {
    overflow: 'hidden',
  },
  backContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  divider: {
    borderRadius: 1,
  },
});

