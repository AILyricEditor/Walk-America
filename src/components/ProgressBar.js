import { StyleSheet, View } from 'react-native';

import { colors } from '../theme';

export function ProgressBar({
  value,
  color = colors.primary,
  trackColor = colors.surfaceMuted,
  height = 8,
}) {
  const progress = Math.min(Math.max(value, 0), 1);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      style={[styles.track, { backgroundColor: trackColor, height, borderRadius: height / 2 }]}
    >
      <View
        style={[
          styles.fill,
          { backgroundColor: color, width: `${progress * 100}%`, borderRadius: height / 2 },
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
