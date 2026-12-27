import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';

/**
 * Header back button styled like the drawer's hamburger button: a round,
 * borderless, transparent touch target. Defaults to the primary colour.
 */
export function HeaderBackButton({
  onPress,
  size = 26,
  label = 'Go back',
  hitSlop = 8,
  color,
  iconElement,
  disabled = false,
  style,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const responsive = useResponsive();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={hitSlop}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          width: responsive.touchTarget,
          height: responsive.touchTarget,
          borderRadius: responsive.touchTarget / 2,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      {iconElement ?? (
        <Ionicons
          name="arrow-back"
          size={size}
          color={color ?? colors.primary}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
});
