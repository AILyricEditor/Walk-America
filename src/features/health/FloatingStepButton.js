import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Input } from '../../components';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { addSimulatedSteps } from './simulatedSteps';

const EDGE_PADDING = 16;

function DragDots({ color }) {
  return (
    <View style={styles.dots}>
      {[0, 1].map((column) => (
        <View key={column} style={styles.dotColumn}>
          {[0, 1, 2].map((row) => (
            <View
              key={row}
              style={[styles.dot, { backgroundColor: color }]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * Navigation-level simulated-step controls: a draggable panel with a
 * continuous steps-per-second flow. It stays fixed on screen while the user
 * moves through the app and feeds today's simulated activity through the same
 * store and query invalidation as manual entry.
 *
 * Visibility is shared through HealthSettingsProvider so the Simulate Steps
 * section can show a matching Show/Hide toggle.
 */
export function FloatingStepButton() {
  const { simulateStepsEnabled, stepOverlayVisible } = useHealthSettings();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const queryClient = useQueryClient();
  const [flowRate, setFlowRate] = useState('10');
  const [flowing, setFlowing] = useState(false);
  const rateRef = useRef(10);
  const parsedRate = Number.parseInt(flowRate, 10);
  const rateValid = Number.isSafeInteger(parsedRate) && parsedRate > 0;
  const displayRate = rateValid ? parsedRate : rateRef.current;

  // The panel is anchored bottom-right by the overlay; drag offsets move it
  // up/left within the screen.
  const position = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const positionRef = useRef({ x: 0, y: 0 });
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panelSizeRef = useRef({ width: 0, height: 0 });
  const layoutRef = useRef({
    width,
    height,
    bottomPadding: insets.bottom + 80,
  });
  layoutRef.current = {
    width,
    height,
    bottomPadding: insets.bottom + 80,
  };

  const clampPosition = useCallback((next) => {
    const {
      width: screenWidth,
      height: screenHeight,
      bottomPadding,
    } = layoutRef.current;
    const { width: panelWidth, height: panelHeight } = panelSizeRef.current;
    const maxLeft = Math.max(
      0,
      screenWidth - panelWidth - EDGE_PADDING * 2,
    );
    const maxUp = Math.max(
      0,
      screenHeight - panelHeight - bottomPadding - EDGE_PADDING,
    );

    return {
      x: Math.min(0, Math.max(-maxLeft, next.x)),
      y: Math.min(0, Math.max(-maxUp, next.y)),
    };
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragStartRef.current = positionRef.current;
      },
      onPanResponderMove: (_event, gesture) => {
        const next = clampPosition({
          x: dragStartRef.current.x + gesture.dx,
          y: dragStartRef.current.y + gesture.dy,
        });
        positionRef.current = next;
        position.setValue(next);
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  useEffect(() => {
    const next = clampPosition(positionRef.current);
    positionRef.current = next;
    position.setValue(next);
  }, [clampPosition, position, width, height, insets.bottom]);

  useEffect(() => {
    if (rateValid) {
      rateRef.current = parsedRate;
    }
  }, [parsedRate, rateValid]);

  // Hiding the overlay or turning simulation off always stops the flow.
  useEffect(() => {
    if (!simulateStepsEnabled || !stepOverlayVisible) {
      setFlowing(false);
    }
  }, [simulateStepsEnabled, stepOverlayVisible]);

  useEffect(() => {
    if (!flowing) {
      return undefined;
    }

    const interval = setInterval(() => {
      const amount = rateRef.current;

      if (!amount) {
        return;
      }

      addSimulatedSteps(amount);
      queryClient.invalidateQueries({ queryKey: ['health'] });
    }, 1000);

    return () => clearInterval(interval);
  }, [flowing, queryClient]);

  if (!simulateStepsEnabled || !stepOverlayVisible) {
    return null;
  }

  const handlePanelLayout = (event) => {
    const { width: panelWidth, height: panelHeight } = event.nativeEvent.layout;

    if (
      panelSizeRef.current.width === panelWidth &&
      panelSizeRef.current.height === panelHeight
    ) {
      return;
    }

    panelSizeRef.current = { width: panelWidth, height: panelHeight };
    const next = clampPosition(positionRef.current);
    positionRef.current = next;
    position.setValue(next);
  };

  const toggleFlow = () => {
    if (flowing) {
      setFlowing(false);
      return;
    }

    if (!rateValid) {
      return;
    }

    rateRef.current = parsedRate;
    setFlowing(true);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { paddingBottom: insets.bottom + 80 }]}
    >
      <Animated.View
        onLayout={handlePanelLayout}
        style={[
          styles.flowPanel,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            transform: position.getTranslateTransform(),
          },
        ]}
      >
        <View
          {...panResponder.panHandlers}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Drag step controls"
          style={styles.dragSurface}
        />

        <View pointerEvents="box-none" style={styles.panelBody}>
          <View pointerEvents="none" style={styles.dragHandle}>
            <DragDots color={colors.textMuted} />
          </View>

          <View pointerEvents="box-none" style={styles.panelContent}>
            <View pointerEvents="box-none" style={styles.flowRow}>
              <Input
                containerStyle={styles.flowInput}
                value={flowRate}
                onChangeText={(text) =>
                  setFlowRate(text.replace(/[^0-9]/g, ''))
                }
                placeholder="Steps/sec"
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={5}
                accessibilityLabel="Simulated steps per second"
              />

              <Button
                variant={flowing ? 'destructive' : 'secondary'}
                size="sm"
                icon={flowing ? 'stop' : 'play'}
                label={flowing ? 'Stop' : 'Start'}
                accessibilityLabel={
                  flowing
                    ? 'Stop continuous simulated steps'
                    : 'Start continuous simulated steps'
                }
                disabled={!flowing && !rateValid}
                onPress={toggleFlow}
              />
            </View>

            <Text pointerEvents="none" style={textStyles.caption}>
              {flowing
                ? `Adding ${displayRate} steps every second.`
                : 'Continuous steps per second.'}
            </Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingHorizontal: EDGE_PADDING,
    zIndex: 100,
  },
  flowPanel: {
    width: '100%',
    maxWidth: 280,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  dragSurface: {
    ...StyleSheet.absoluteFillObject,
  },
  panelBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  panelContent: {
    flex: 1,
    gap: 6,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dragHandle: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dots: {
    flexDirection: 'row',
    gap: 2,
  },
  dotColumn: {
    gap: 2,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  flowInput: {
    flex: 1,
  },
});
