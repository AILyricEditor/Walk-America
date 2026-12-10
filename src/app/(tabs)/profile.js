import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Screen } from '../../components/Screen';
import { useAuth } from '../../providers/AuthProvider';
import {
  buttons,
  colors,
  fontSizes,
  fontWeights,
  radii,
  spacing,
  surfaces,
  textStyles,
} from '../../theme';

export default function ProfileScreen() {
  const { user, isLoading, isConfigured, signInWithGoogle, signOut } = useAuth();
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);

  const handleSignIn = async () => {
    setStatus('loading');
    setError(null);

    try {
      const result = await signInWithGoogle();
      setStatus(result?.status === 'cancelled' ? 'cancelled' : 'idle');
    } catch (signInError) {
      setError(signInError.message ?? 'Google sign-in failed.');
      setStatus('error');
    }
  };

  const name =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Walker';
  const initial = name.trim().charAt(0).toUpperCase();

  let content;

  if (isLoading) {
    content = (
      <View style={[surfaces.card, styles.card, styles.loadingRow]}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={textStyles.bodyMuted}>Loading your account…</Text>
      </View>
    );
  } else if (!isConfigured) {
    content = (
      <View style={[surfaces.card, styles.card]}>
        <Ionicons name="cloud-offline-outline" size={24} color={colors.textMuted} />
        <Text style={textStyles.subheading}>Supabase is not configured</Text>
        <Text style={textStyles.bodyMuted}>
          Add the public Supabase URL and publishable key to the app environment to
          enable sign-in.
        </Text>
      </View>
    );
  } else if (user) {
    content = (
      <View style={[surfaces.card, styles.card]}>
        <View style={styles.accountRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.accountText}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {user.email ? (
              <Text style={textStyles.caption} numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
          </View>
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
        </View>

        <Text style={textStyles.caption}>
          Signed in with Google. Your saved routes are tied to this account.
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => signOut()}
          style={({ pressed }) => [
            buttons.base,
            buttons.outline,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.primary} />
          <Text style={buttons.outlineLabel}>Sign out</Text>
        </Pressable>
      </View>
    );
  } else {
    content = (
      <View style={[surfaces.card, styles.card]}>
        <Text style={textStyles.subheading}>Sign in to keep your journey</Text>
        <Text style={textStyles.bodyMuted}>
          Save routes, reopen them later, and keep your walking data tied to your
          account.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          disabled={status === 'loading'}
          onPress={handleSignIn}
          style={({ pressed }) => [
            buttons.base,
            styles.googleButton,
            status === 'loading' && buttons.disabled,
            pressed && styles.pressed,
          ]}
        >
          {status === 'loading' ? (
            <ActivityIndicator size="small" color={colors.text} />
          ) : (
            <Ionicons name="logo-google" size={18} color={colors.text} />
          )}
          <Text style={styles.googleLabel}>
            {status === 'loading' ? 'Connecting…' : 'Continue with Google'}
          </Text>
        </Pressable>

        {status === 'cancelled' ? (
          <Text style={textStyles.caption}>Sign-in cancelled.</Text>
        ) : null}

        {error ? (
          <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
        ) : null}

        <Text style={textStyles.caption}>
          Authentication is handled by Google and Supabase. This app never stores
          your Google password.
        </Text>
      </View>
    );
  }

  return (
    <Screen title="Profile" description="Your account and walking identity.">
      <View style={styles.content}>{content}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    marginTop: spacing.md,
    width: '100%',
    maxWidth: 520,
  },
  card: {
    gap: spacing.md,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  avatarText: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  accountText: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  googleButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  googleLabel: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  pressed: {
    opacity: 0.85,
  },
  errorText: {
    color: colors.error,
  },
});
