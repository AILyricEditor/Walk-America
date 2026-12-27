import { Ionicons } from '@expo/vector-icons';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { usePressScale } from '../hooks/usePressScale';
import { useTheme, useThemedStyles } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';
import { fontSizes, fontWeights, spacing } from '../theme';

/**
 * Compact action tile used on the Home dashboard. `variant="primary"` colors
 * the icon green; the surface stays neutral.
 */
export function QuickAction({ icon, label, onPress, variant = 'outline', style }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const responsive = useResponsive();
  const isPrimary = variant === 'primary';
  const { scaleStyle, onPressIn, onPressOut } = usePressScale(0.98);

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          flexBasis: `${Math.floor(100 / responsive.gridColumns)}%`,
          minWidth: 0,
        },
        style,
        scaleStyle,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => [
          theme.surfaces.cardInteractive,
          styles.tile,
          {
            minHeight: responsive.touchTarget + 16,
            padding: responsive.isCompact ? spacing.sm + 2 : spacing.sm + 4,
          },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.iconBadge, { backgroundColor: colors.surfaceInset }]}>
          <Ionicons
            name={icon}
            size={18}
            color={isPrimary ? colors.primary : colors.text}
          />
        </View>
        <Text
          style={[styles.label, { fontSize: responsive.font(fontSizes.sm) }]}
          numberOfLines={2}
        >
          {label}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </Pressable>
    </Animated.View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    wrapper: {
      flexBasis: '45%',
      flexGrow: 1,
    },
    tile: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      padding: spacing.sm + 4,
    },
    iconBadge: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      flex: 1,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    pressed: {
      opacity: 0.9,
    },
  });
