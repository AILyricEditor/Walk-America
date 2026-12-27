import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';

import { ProfileAvatar as KitProfileAvatar } from '../../components/ui/drawer';
import { KitProvider } from '../../lib/kit';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { AvatarPresetIcon } from './AvatarPresetIcon';
import { getAvatarPreset, isAvatarUrl } from './avatars';

/**
 * Resolves the single avatar value into what should be rendered: a preset,
 * an uploaded image URL, or the user's initial.
 */
export function resolveAvatar(avatar) {
  const preset = getAvatarPreset(avatar);

  if (preset) {
    return { kind: 'preset', preset };
  }

  if (isAvatarUrl(avatar)) {
    return { kind: 'image', uri: avatar };
  }

  return { kind: 'initial' };
}

/**
 * One grey darker than the lightest edge: the border line on light surfaces,
 * the disabled text grey on dark ones.
 */
function edgeColor(theme) {
  return theme.mode === 'dark'
    ? theme.colors.textDisabled
    : theme.colors.border;
}

/**
 * The app avatar, matching the navigation drawer: a name-tinted circle with
 * up to two initials or the chosen preset glyph, and an uploaded picture with
 * a thin grey edge. `style`, `onLoad` and `onError` apply to uploaded
 * pictures.
 *
 * Admin status is automatic for the signed-in user. Avatars default to the
 * current user; pass `userId` when rendering someone else so the admin badge
 * is never borrowed from the viewer. `admin` remains an explicit override.
 */
export function ProfileAvatar({
  avatar,
  name = '',
  size = 48,
  style,
  onLoad,
  onError,
  admin,
  userId,
}) {
  const { theme } = useTheme();
  const { user, isAdmin } = useAuth();
  const resolved = resolveAvatar(avatar);
  const showAdmin =
    admin ?? (isAdmin && (!userId || userId === user?.id));

  let content;

  // An uploaded picture keeps its own thin grey edge instead of the drawer's
  // name-tinted ring. The border lives on a wrapper: an Image's own border
  // gets clipped by its rounded corners on some platforms.
  if (resolved.kind === 'image') {
    content = (
      <View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 1,
            borderColor: edgeColor(theme),
          },
          style,
        ]}
      >
        <Image
          source={{ uri: resolved.uri }}
          accessibilityLabel={`${name || 'User'} avatar`}
          onLoad={onLoad}
          onError={onError}
          style={{ width: '100%', height: '100%', borderRadius: size / 2 }}
        />
      </View>
    );
  } else {
    const glyph =
      resolved.kind === 'preset' ? (
        <AvatarPresetIcon
          preset={resolved.preset}
          size={Math.round(size * 0.4)}
        />
      ) : undefined;

    // The avatar circle is an ExpoKit component; give it the app's theme so its
    // name-tinted colours match what the drawer shows in light and dark mode.
    content = (
      <KitProvider scheme={theme.mode}>
        <KitProfileAvatar
          name={name || 'Walker'}
          size={size}
          glyph={glyph}
        />
      </KitProvider>
    );
  }

  if (!showAdmin) {
    return content;
  }

  // Scale the badge with the avatar, but keep it legible on small avatars and
  // from dominating large ones.
  const badgeHeight = Math.max(16, Math.min(30, Math.round(size * 0.32)));
  const badgeIconSize = Math.max(9, Math.round(badgeHeight * 0.55));
  const badgeFontSize = Math.max(8, Math.round(badgeHeight * 0.44));
  const badgePadding = Math.max(4, Math.round(badgeHeight * 0.28));
  const badgeGap = Math.max(1, Math.round(badgeHeight * 0.12));
  const badgeBorderWidth = Math.max(1, Math.round(badgeHeight * 0.08));

  return (
    <View style={{ width: size, height: size }}>
      {content}
      <View
        pointerEvents="none"
        style={[
          styles.adminBadgeWrap,
          { bottom: -Math.round(badgeHeight * 0.35) },
        ]}
      >
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Administrator"
          style={[
            styles.adminBadge,
            {
              height: badgeHeight,
              borderRadius: badgeHeight / 2,
              paddingHorizontal: badgePadding,
              gap: badgeGap,
              borderWidth: badgeBorderWidth,
              borderColor: theme.colors.background,
              backgroundColor: theme.colors.primary,
            },
          ]}
        >
          <Ionicons
            name="shield-checkmark"
            size={badgeIconSize}
            color={theme.colors.onPrimary}
          />
          <Text
            numberOfLines={1}
            style={[
              styles.adminBadgeLabel,
              {
                fontSize: badgeFontSize,
                lineHeight: badgeFontSize + 2,
                color: theme.colors.onPrimary,
              },
            ]}
          >
            Admin
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  adminBadgeWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminBadgeLabel: {
    fontWeight: '700',
    letterSpacing: 0.1,
    includeFontPadding: false,
  },
});
