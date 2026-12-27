import { useCallback, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';

/**
 * Edge shadow for horizontal scroll containers.
 *
 * `useScrollEdges` reports how strongly each edge currently hides content,
 * and `ScrollEdgeShadow` paints soft inset shadows in the container's own
 * background color over those edges. The shadow is scroll-driven: it grows
 * from nothing to its full size over the first `EDGE_REVEAL_DISTANCE` pixels
 * of scroll (and shrinks again near the opposite end).
 */
const EDGE_THRESHOLD = 1;
const EDGE_REVEAL_DISTANCE = 4;

export function useScrollEdges() {
  const edges = useRef({
    left: new Animated.Value(0),
    right: new Animated.Value(0),
  }).current;
  const metrics = useRef({ viewportWidth: 0, contentWidth: 0, offsetX: 0 });
  const progress = useRef({ left: 0, right: 0 });

  const update = useCallback(() => {
    const { viewportWidth, contentWidth, offsetX } = metrics.current;
    const maxOffset = Math.max(contentWidth - viewportWidth, 0);
    const scrollable = maxOffset > EDGE_THRESHOLD;
    const clamp = value => Math.min(Math.max(value, 0), 1);
    const next = {
      left: scrollable ? clamp(offsetX / EDGE_REVEAL_DISTANCE) : 0,
      right: scrollable
        ? clamp((maxOffset - offsetX) / EDGE_REVEAL_DISTANCE)
        : 0,
    };

    // Animated.Value updates skip React rendering, so only touch the nodes
    // when the progress actually changes.
    if (progress.current.left !== next.left) {
      progress.current.left = next.left;
      edges.left.setValue(next.left);
    }

    if (progress.current.right !== next.right) {
      progress.current.right = next.right;
      edges.right.setValue(next.right);
    }
  }, [edges]);

  const onScroll = useCallback(
    event => {
      metrics.current.offsetX = event.nativeEvent.contentOffset.x;
      update();
    },
    [update],
  );

  const onContentSizeChange = useCallback(
    width => {
      metrics.current.contentWidth = width;
      update();
    },
    [update],
  );

  const onLayout = useCallback(
    event => {
      metrics.current.viewportWidth = event.nativeEvent.layout.width;
      update();
    },
    [update],
  );

  return {
    edges,
    scrollProps: {
      onScroll,
      onContentSizeChange,
      onLayout,
      scrollEventThrottle: 16,
    },
  };
}

/** Accepts a number, a boolean or an Animated node for the edge opacity. */
function normalizeOpacity(value) {
  if (value && typeof value === 'object') {
    return value;
  }

  return value ? 1 : 0;
}

export function ScrollEdgeShadow({
  left = true,
  right = true,
  color,
  size = 18,
  style,
}) {
  const { theme } = useTheme();
  const shadowColor = color ?? theme.colors.background;

  const shadow = offsetX => ({
    offsetX,
    offsetY: 0,
    blurRadius: size * 0.6,
    spreadDistance: -size * 0.45,
    color: shadowColor,
    inset: true,
  });

  return (
    <>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          StyleSheet.absoluteFill,
          {
            boxShadow: [shadow(size)],
            opacity: normalizeOpacity(left),
          },
          style,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          StyleSheet.absoluteFill,
          {
            boxShadow: [shadow(-size)],
            opacity: normalizeOpacity(right),
          },
          style,
        ]}
      />
    </>
  );
}
