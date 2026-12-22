import { Ionicons } from '@expo/vector-icons';
import { Animated, ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { usePressScale } from '../hooks/usePressScale';
import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';

/**
 * Button variants:
 * - primary: filled green, white text.
 * - secondary: elevated neutral surface, subtle border, theme text.
 * - ghost: text-only green.
 * - destructive: muted red surface, red text.
 *
 * Press feedback is a quick, subtle scale-down (disabled for reduced motion).
 * `style` targets the outer container; use `compact` for zero side padding.
 */
const VARIANTS = {
  primary: {
    surface: 'primary',
    label: 'label',
    icon: 'onPrimary',
    spinner: 'onPrimary',
  },
  secondary: {
    surface: 'secondary',
    label: 'secondaryLabel',
    icon: 'text',
    spinner: 'primary',
  },
  ghost: {
    surface: 'ghost',
    label: 'ghostLabel',
    icon: 'primary',
    spinner: 'primary',
  },
  destructive: {
    surface: 'destructive',
    label: 'destructiveLabel',
    icon: 'destructiveText',
    spinner: 'destructiveText',
  },
};

export function Button({
  variant = 'primary',
  size = 'md',
  label,
  icon,
  iconElement,
  onPress,
  disabled = false,
  loading = false,
  fullWidth = false,
  compact = false,
  accessibilityLabel,
  spinnerColor,
  style,
  textStyle,
}) {
  const { theme } = useTheme();
  const { buttons, colors } = theme;
  const tokens = VARIANTS[variant] ?? VARIANTS.primary;
  const isDisabled = disabled || loading;
  const { scaleStyle, onPressIn, onPressOut } = usePressScale();

  return (
    <Animated.View
      style={[fullWidth && styles.fullWidth, style, scaleStyle]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => [
          buttons.base,
          buttons[tokens.surface],
          size === 'sm' && styles.small,
          compact && styles.compact,
          isDisabled && buttons.disabled,
          pressed && styles.pressed,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={spinnerColor ?? colors[tokens.spinner]}
          />
        ) : iconElement ? (
          iconElement
        ) : icon ? (
          <Ionicons name={icon} size={18} color={colors[tokens.icon]} />
        ) : null}
        {!loading && label ? (
          <Text style={[buttons[tokens.label], textStyle]} numberOfLines={1}>
            {label}
          </Text>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  small: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  compact: {
    paddingHorizontal: 0,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.9,
  },
});
