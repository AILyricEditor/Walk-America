import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../theme';
import { DrawerMenuButton } from './AppDrawer';

/**
 * Shared top bar for tab screens: hamburger menu on the left, optional back
 * button and actions, and the signed-in user's avatar on the right.
 */
export function AppHeader({ onBack, actions, style }) {
  const router = useRouter();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { colors } = theme;

  const name =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    null;
  const initial = name ? name.trim().charAt(0).toUpperCase() : null;

  return (
    <View style={[styles.header, style]}>
      <View style={styles.left}>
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
        <DrawerMenuButton size={26} style={styles.menuButton} />
      </View>

      <View style={styles.right}>
        {actions}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          onPress={() => router.navigate('/profile')}
          style={({ pressed }) => [
            styles.avatar,
            {
              backgroundColor: colors.surfaceInset,
              borderColor: colors.border,
            },
            pressed && styles.pressed,
          ]}
        >
          {initial ? (
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {initial}
            </Text>
          ) : (
            <Ionicons name="person-outline" size={20} color={colors.primary} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderColor: 'transparent',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  avatarText: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
  },
  pressed: {
    opacity: 0.8,
  },
});
