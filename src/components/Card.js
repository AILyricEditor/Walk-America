import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';

/**
 * Three card roles:
 * - standard: primary information surface, no prominent border.
 * - interactive: clickable/selectable content, slightly elevated with a border.
 * - feature: large hero card.
 * - inset: recessed container for inputs, controls, and embedded elements.
 */
const SURFACE_ROLES = {
  standard: 'card',
  interactive: 'cardInteractive',
  feature: 'cardFeature',
  inset: 'inset',
};

export function Card({
  variant = 'standard',
  onPress,
  style,
  children,
  ...rest
}) {
  const { theme } = useTheme();
  const responsive = useResponsive();
  const surface = theme.surfaces[SURFACE_ROLES[variant] ?? SURFACE_ROLES.standard];
  const padding = { padding: responsive.cardPadding };
  const isPressable = typeof onPress === 'function';

  if (isPressable) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [surface, padding, pressed && styles.pressed, style]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[surface, padding, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
});
