import { useRouter } from 'expo-router';
import { forwardRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProfileAvatar } from '../features/profile/ProfileAvatar';
import { useAuth } from '../providers/AuthProvider';
import { useResponsiveThemedStyles } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';
import { spacing } from '../theme';
import { HeaderNavPill } from './HeaderNavPill';

/**
 * Shared top bar for app screens: a combined back/drawer navigation pill on
 * the left, optional actions, and the signed-in user's avatar on the right.
 * `showAvatar` lets screens that already present the profile hide it.
 */
function AppHeaderInner({ onBack, beforeBack, actions, style, showAvatar = true, showMenu = true }, ref) {
  const router = useRouter();
  const { user, profile } = useAuth();
  const responsive = useResponsive();
  const styles = useResponsiveThemedStyles(createStyles);

  const name =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    '';

  return (
    <View style={[styles.header, style]}>
      <View style={styles.left}>
        <HeaderNavPill ref={ref} onBack={onBack} beforeBack={beforeBack} showMenu={showMenu} />
      </View>

      <View style={styles.right}>
        {actions}
        {showAvatar ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.navigate('/profile')}
            style={({ pressed }) => [
              styles.avatar,
              pressed && styles.pressed,
            ]}
          >
            <ProfileAvatar
              avatar={profile?.avatar_url}
              name={name}
              size={responsive.touchTarget}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export const AppHeader = forwardRef(AppHeaderInner);

const createStyles = (_, responsive) =>
  StyleSheet.create({
    header: {
      minHeight: responsive.touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: responsive.isCompact ? spacing.sm : spacing.md,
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
    avatar: {
      width: responsive.touchTarget,
      height: responsive.touchTarget,
      borderRadius: responsive.touchTarget / 2,
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.5)',
    },
    pressed: {
      opacity: 0.8,
    },
  });

