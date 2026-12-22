import { Ionicons } from '@expo/vector-icons';
import { Image, Text, View } from 'react-native';

import { useTheme } from '../../providers/ThemeProvider';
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
 * Renders a chosen avatar preset, an image URL, or the user's initial. Used by
 * onboarding and the profile screen so both stay in sync.
 */
export function ProfileAvatar({
  avatar,
  name = '',
  size = 48,
  style,
  onLoad,
  onError,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const resolved = resolveAvatar(avatar);
  const initial = name.trim().charAt(0).toUpperCase();
  const radius = size / 2;

  if (resolved.kind === 'image') {
    return (
      <Image
        source={{ uri: resolved.uri }}
        accessibilityLabel={`${name || 'User'} avatar`}
        onLoad={onLoad}
        onError={onError}
        style={[
          { width: size, height: size, borderRadius: radius },
          style,
        ]}
      />
    );
  }

  return (
    <View
      accessibilityLabel={`${name || 'User'} avatar`}
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceInset,
        },
        style,
      ]}
    >
      {resolved.kind === 'preset' ? (
        <Ionicons
          name={resolved.preset.icon}
          size={Math.round(size * 0.45)}
          color={colors.primary}
        />
      ) : initial ? (
        <Text
          style={{
            fontSize: Math.round(size * 0.38),
            fontWeight: '700',
            color: colors.primary,
          }}
        >
          {initial}
        </Text>
      ) : (
        <Ionicons
          name="person-outline"
          size={Math.round(size * 0.45)}
          color={colors.primary}
        />
      )}
    </View>
  );
}
