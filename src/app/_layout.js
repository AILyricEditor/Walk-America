import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useWebAutofillStyles } from '../hooks/useWebAutofillStyles';
import { AppProviders } from '../providers/AppProviders';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';

// These auth pages are still reachable with a session because recovery
// establishes a temporary session before the new password is saved.
const RECOVERY_ROUTES = new Set(['forgot-password', 'reset-password']);

function useAuthRedirects() {
  const {
    session,
    isLoading,
    profile,
    profileLoading,
    profileError,
    isConfigured,
  } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();
  const segmentKey = segments.join('/');

  useEffect(() => {
    if (!isConfigured || !navigationState?.key || isLoading) {
      return;
    }

    const group = segments[0];
    const page = segments[1];
    const inAuth = group === '(auth)';
    const inOnboarding = group === 'onboarding';
    const inCallback = group === 'auth-callback';
    const isRecoveryRoute = inAuth && RECOVERY_ROUTES.has(page);

    if (!session) {
      if (!inAuth && !inCallback) {
        router.replace('/sign-in');
      }
      return;
    }

    if (profileLoading || inCallback) {
      return;
    }

    // The profile request starts right after the session is restored. Wait for
    // it instead of briefly treating a returning user as a new one.
    if (!profile && !profileError) {
      return;
    }

    const onboarded = Boolean(profile?.onboarding_completed_at);

    if (!onboarded) {
      if (!inOnboarding && !isRecoveryRoute) {
        router.replace('/onboarding');
      }
      return;
    }

    if (inOnboarding || (inAuth && !isRecoveryRoute)) {
      router.replace('/');
    }
  }, [
    isConfigured,
    isLoading,
    navigationState?.key,
    profile,
    profileError,
    profileLoading,
    router,
    segmentKey,
    segments,
    session,
  ]);
}

function RootNavigator() {
  const { theme } = useTheme();
  const { isLoading, session, profile, profileLoading, profileError } =
    useAuth();
  useWebAutofillStyles(theme.colors);
  useAuthRedirects();

  const waitingForProfile =
    Boolean(session) && !profile && !profileError;
  const showBootScreen =
    isLoading || (Boolean(session) && (profileLoading || waitingForProfile));

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth-callback" />
      </Stack>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      {showBootScreen ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.boot,
            { backgroundColor: theme.colors.background },
          ]}
        >
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={{ color: theme.colors.textMuted }}>
            Loading your account…
          </Text>
        </View>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}

const styles = StyleSheet.create({
  boot: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    zIndex: 10,
  },
});
