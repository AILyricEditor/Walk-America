import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../providers/ThemeProvider';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Progress track and fill.
 *
 * With `animate`, the fill replays from zero each time the containing screen
 * regains focus, then transitions smoothly on later value changes. It never
 * loops, and the final value is shown immediately when reduced motion is on.
 */
export function ProgressBar({
  value,
  color,
  trackColor,
  height = 8,
  accessibilityLabel,
  animate = false,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const fillColor = color ?? colors.primary;
  const track = trackColor ?? colors.surfaceInset;
  const progress = Math.min(Math.max(value, 0), 1);
  const reduceMotion = useReduceMotion();
  const scaleX = useRef(new Animated.Value(1)).current;
  const previousProgressRef = useRef(progress);

  const progressRef = useRef(progress);
  const animateRef = useRef(animate);
  const reduceMotionRef = useRef(reduceMotion);
  progressRef.current = progress;
  animateRef.current = animate;
  reduceMotionRef.current = reduceMotion;

  const run = useCallback(
    (fromStart) => {
      const target = progressRef.current;

      if (!animateRef.current || reduceMotionRef.current) {
        scaleX.stopAnimation();
        scaleX.setValue(1);
        previousProgressRef.current = target;
        return;
      }

      if (fromStart) {
        scaleX.stopAnimation();
        scaleX.setValue(0);
      } else {
        const previous = previousProgressRef.current;

        if (target > 0 && previous > 0 && previous !== target) {
          // Continue from the previous fill width, then grow/shrink to target.
          scaleX.setValue(Math.min(previous / target, 1));
        }
      }

      previousProgressRef.current = target;

      Animated.timing(scaleX, {
        toValue: 1,
        duration: fromStart ? 650 : 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    },
    [scaleX],
  );

  useFocusEffect(
    useCallback(() => {
      run(true);
      return () => {
        scaleX.stopAnimation();
      };
    }, [run, scaleX]),
  );

  // Tracks whether the first render was already handled by the focus effect.
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!animate) {
      scaleX.setValue(1);
      return;
    }

    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }

    run(false);
  }, [progress, animate, scaleX, run]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      style={[
        styles.track,
        { backgroundColor: track, height, borderRadius: height / 2 },
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            backgroundColor: fillColor,
            width: `${progress * 100}%`,
            borderRadius: height / 2,
            transform: [{ scaleX }],
            transformOrigin: ['0%', '50%', 0],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
