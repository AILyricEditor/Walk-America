import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { buttons, colors } from '../theme';

export function QuickAction({ icon, label, onPress, variant = 'outline', style }) {
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        buttons.base,
        isPrimary ? buttons.primary : buttons.outline,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={isPrimary ? colors.textInverse : colors.primary}
      />
      <Text style={isPrimary ? buttons.label : buttons.outlineLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.8,
  },
});
