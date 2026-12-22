import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Tracks the OS reduced-motion accessibility setting. Animations should jump
 * straight to their final state when this is true.
 */
export function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) {
          setReduceMotion(Boolean(enabled));
        }
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(Boolean(enabled)),
    );

    // React Native Web may not surface the preference; matchMedia does.
    let mediaQuery = null;
    let mediaListener = null;

    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      window.matchMedia
    ) {
      mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReduceMotion(mediaQuery.matches);
      mediaListener = (event) => setReduceMotion(event.matches);
      mediaQuery.addEventListener?.('change', mediaListener);
    }

    return () => {
      mounted = false;
      subscription?.remove?.();
      if (mediaQuery && mediaListener) {
        mediaQuery.removeEventListener?.('change', mediaListener);
      }
    };
  }, []);

  return reduceMotion;
}
