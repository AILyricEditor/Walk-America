import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';

/** Shared page header: optional back button, title, description, trailing action. */
export function ScreenHeader({
  title,
  description,
  onBack,
  action,
  style,
}) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;

  return (
    <View style={[styles.header, style]}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onBack}
          style={({ pressed }) => [
            styles.iconButton,
            { borderColor: colors.border, backgroundColor: colors.surface },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </Pressable>
      ) : null}

      <View style={styles.text}>
        <Text style={textStyles.title}>{title}</Text>
        {description ? (
          <Text style={textStyles.bodyMuted}>{description}</Text>
        ) : null}
      </View>

      {action ?? null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.8,
  },
});
