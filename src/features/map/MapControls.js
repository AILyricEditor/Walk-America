import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '../../theme';

function ControlButton({ icon, label, onPress, active = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={active ? colors.secondary : colors.primary} />
    </Pressable>
  );
}

export function MapControls({
  onZoomIn,
  onZoomOut,
  onRecenter,
  onLocate,
  locating = false,
}) {
  return (
    <View style={styles.container}>
      <ControlButton icon="add" label="Zoom in" onPress={onZoomIn} />
      <View style={styles.divider} />
      <ControlButton icon="remove" label="Zoom out" onPress={onZoomOut} />
      <View style={styles.divider} />
      <ControlButton icon="navigate-outline" label="Recenter journey" onPress={onRecenter} />
      <View style={styles.divider} />
      <ControlButton
        icon={locating ? 'locate' : 'locate-outline'}
        label="Show my location"
        onPress={onLocate}
        active={locating}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    overflow: 'hidden',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  button: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
  },
});
