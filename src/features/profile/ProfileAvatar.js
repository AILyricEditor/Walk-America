import { Image, StyleSheet, Text, View } from 'react-native';

import { ProfileAvatar as KitProfileAvatar } from '../../components/ui/drawer';
import { KitProvider } from '../../lib/kit';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { AvatarPresetIcon } from './AvatarPresetIcon';
import { getAvatarPreset, isAvatarUrl } from './avatars';
import { useProgression } from './useProgression';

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
 * The player's current level (Phase 2) is shown in the compact green badge
 * at the bottom of the avatar — the position previously used by the admin
 * badge, which is temporarily hidden visually (admin role logic and
 * authorization are unchanged; the `admin` prop is still accepted).
 *
 * Avatars default to the current user, whose level comes from the shared
 * progression query (React Query dedupes it across every avatar). Pass
 * `userId` when rendering someone else so the viewer's level is never
 * borrowed, or pass an explicit `level` to override.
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
  level,
}) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const resolved = resolveAvatar(avatar);
  const isOwnAvatar = !userId || userId === user?.id;
  const progressionQuery = useProgression(isOwnAvatar ? user?.id : null);
  const currentLevel =
    level ?? progressionQuery.data?.currentLevel;
  const showLevelBadge =
    Number.isFinite(Number(currentLevel)) && Number(currentLevel) >= 1;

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

  if (!showLevelBadge) {
    return content;
  }

  // Same placement and scaling as the former admin badge: centered on the
  // bottom edge, overlapping the avatar. It is absolutely positioned inside
  // a fixed size×size wrapper, so appearing once progression loads never
  // shifts layout. Scale with the avatar, but keep the number legible on
  // small avatars and from dominating large ones.
  const badgeHeight = Math.max(14, Math.min(30, Math.round(size * 0.32)));
  const badgeFontSize = Math.max(8, Math.round(badgeHeight * 0.5));
  const badgePadding = Math.max(4, Math.round(badgeHeight * 0.3));
  const badgeBorderWidth = Math.max(1, Math.round(badgeHeight * 0.08));

  return (
    <View style={{ width: size, height: size }}>
      {content}
      <View
        pointerEvents="none"
        style={[
          styles.levelBadgeWrap,
          { bottom: -Math.round(badgeHeight * 0.35) },
        ]}
      >
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Level ${Number(currentLevel)}`}
          style={[
            styles.levelBadge,
            {
              height: badgeHeight,
              minWidth: badgeHeight,
              borderRadius: badgeHeight / 2,
              paddingHorizontal: badgePadding,
              borderWidth: badgeBorderWidth,
              borderColor: theme.colors.background,
              backgroundColor: theme.colors.primary,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.levelBadgeLabel,
              {
                fontSize: badgeFontSize,
                lineHeight: badgeFontSize + 2,
                color: theme.colors.onPrimary,
              },
            ]}
          >
            Lv. {Number(currentLevel)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  levelBadgeWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelBadgeLabel: {
    fontWeight: '700',
    letterSpacing: 0.1,
    includeFontPadding: false,
    textAlign: 'center',
  },
});
