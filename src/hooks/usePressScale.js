import { useCallback, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { useReduceMotion } from './useReduceMotion';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Subtle press-down scale for buttons and action tiles. Returns the animated
 * style plus press handlers. Snaps to normal size when reduced motion is on.
 */
export function usePressScale(pressedScale = 0.97) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReduceMotion();

  const animateTo = useCallback(
    (toValue, duration) => {
      if (reduceMotion) {
        scale.setValue(1);
        return;
      }

      Animated.timing(scale, {
        toValue,
        duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    },
    [reduceMotion, scale],
  );

  return {
    scaleStyle: { transform: [{ scale }] },
    onPressIn: () => animateTo(pressedScale, 90),
    onPressOut: () => animateTo(1, 140),
  };
}
