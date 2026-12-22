import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text } from 'react-native';

import { useReduceMotion } from '../hooks/useReduceMotion';

const defaultFormat = (value) => Math.round(value).toLocaleString();

/**
 * Small reusable number transition. Animates from the previous value to the
 * new one; `fromZeroOnMount` counts up on first appearance. Non-numeric values
 * render as "--". With reduced motion the final value is shown immediately.
 */
export function AnimatedNumber({
  value,
  format = defaultFormat,
  duration = 600,
  style,
  fromZeroOnMount = false,
  ...textProps
}) {
  const reduceMotion = useReduceMotion();
  const isNumeric = Number.isFinite(value);
  const target = isNumeric ? value : 0;
  const initial = fromZeroOnMount && !reduceMotion ? 0 : target;
  const [display, setDisplay] = useState(initial);
  const animated = useRef(new Animated.Value(initial)).current;

  useEffect(() => {
    if (reduceMotion) {
      animated.stopAnimation();
      animated.setValue(target);
      setDisplay(target);
      return undefined;
    }

    const listener = animated.addListener(({ value: next }) => setDisplay(next));
    // Safety net: guarantee the exact final value even if frames are dropped.
    const settleTimeout = setTimeout(() => setDisplay(target), duration + 150);
    animated.stopAnimation();
    Animated.timing(animated, {
      toValue: target,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    return () => {
      clearTimeout(settleTimeout);
      animated.removeListener(listener);
    };
  }, [target, duration, reduceMotion, animated]);

  useEffect(
    () => () => {
      animated.stopAnimation();
    },
    [animated],
  );

  if (!isNumeric) {
    return (
      <Text style={style} {...textProps}>
        --
      </Text>
    );
  }

  return (
    <Text style={style} {...textProps}>
      {format(display)}
    </Text>
  );
}
