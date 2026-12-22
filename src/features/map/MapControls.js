import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { radii, spacing } from '../../theme';

function ControlButton({
  icon,
  label,
  onPress,
  active = false,
  tone = 'primary',
  Icon = Ionicons,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const iconColor = active
    ? colors.primaryHighlight
    : tone === 'error'
      ? colors.error
      : colors.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} size={20} color={iconColor} />
    </Pressable>
  );
}

export function MapControls({
  onZoomIn,
  onZoomOut,
  onRecenter,
  onLocate,
  locating = false,
  showZoom = true,
  onClearRoute = null,
  onMenu = null,
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.container}>
      {onMenu ? (
        <>
          <ControlButton icon="menu" label="Open navigation menu" onPress={onMenu} />
          <View style={styles.divider} />
        </>
      ) : null}
      {showZoom ? (
        <>
          <ControlButton icon="add" label="Zoom in" onPress={onZoomIn} />
          <View style={styles.divider} />
          <ControlButton icon="remove" label="Zoom out" onPress={onZoomOut} />
          <View style={styles.divider} />
        </>
      ) : null}
      <ControlButton icon="navigate-outline" label="Recenter journey" onPress={onRecenter} />
      <View style={styles.divider} />
      <ControlButton
        icon={locating ? 'locate' : 'locate-outline'}
        label="Show my location"
        onPress={onLocate}
        active={locating}
      />
      {onClearRoute ? (
        <>
          <View style={styles.divider} />
          <ControlButton
            Icon={MaterialCommunityIcons}
            icon="delete-restore"
            label="Clear route points"
            onPress={onClearRoute}
            tone="error"
          />
        </>
      ) : null}
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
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
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.surfaceInset,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
  },
});
