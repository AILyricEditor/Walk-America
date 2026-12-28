import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useWebAutofillStyles } from "../hooks/useWebAutofillStyles";
import { OverlayProvider } from "../components/OverlayHost";
import { AppProviders } from "../providers/AppProviders";
import { useAuth } from "../providers/AuthProvider";
import { RouteTransitionProvider } from "../providers/RouteTransitionProvider";
import { useTheme } from "../providers/ThemeProvider";
import { spacing } from "../theme";
import { AppBottomNav } from "../components/AppBottomNav";
import { AppDrawer } from "../components/AppDrawer";
import { FloatingStepButton } from "../features/health/FloatingStepButton";
import { Toaster } from "../components/ui/toast";
import { KitProvider } from "../lib/kit";
import { getRouteKind, ROUTE_KIND } from "../config/navigation";

// These auth pages are still reachable with a session because recovery
// establishes a temporary session before the new password is saved.
const RECOVERY_ROUTES = new Set(["forgot-password", "reset-password"]);

/** Only trust a profile that belongs to the active session's user. */
function getCurrentProfile(profile, session) {
  const userId = session?.user?.id;

  return userId && profile?.id === userId ? profile : null;
}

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
  const segmentKey = segments.join("/");

  useEffect(() => {
    if (!isConfigured || !navigationState?.key || isLoading) {
      return;
    }

    const group = segments[0];
    const page = segments[1];
    const inAuth = group === "(auth)";
    const inOnboarding = group === "onboarding";
    const inCallback = group === "auth-callback";
    const isRecoveryRoute = inAuth && RECOVERY_ROUTES.has(page);
    const currentProfile = getCurrentProfile(profile, session);

    if (!session) {
      if (!inAuth && !inCallback) {
        router.replace("/sign-in");
      }
      return;
    }

    // Wait for the active user's profile before choosing a destination; never
    // assume onboarding is complete (or incomplete) from a stale profile.
    if (profileLoading || (!currentProfile && !profileError)) {
      return;
    }

    const onboarded = Boolean(currentProfile?.onboarding_completed_at);

    if (!onboarded) {
      if (!inOnboarding && !isRecoveryRoute) {
        router.replace("/onboarding");
      }
      return;
    }

    if (inOnboarding || inCallback || (inAuth && !isRecoveryRoute)) {
      router.replace("/");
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
  const {
    isLoading,
    session,
    profile,
    profileLoading,
    profileError,
    isConfigured,
  } = useAuth();
  useWebAutofillStyles(theme.colors);
  useAuthRedirects();

  const navigationState = useRootNavigationState();
  const segments = useSegments();
  const group = segments[0];
  const page = segments[1];
  const inAuth = group === "(auth)";
  const inOnboarding = group === "onboarding";
  const inCallback = group === "auth-callback";
  const isRecoveryRoute = inAuth && RECOVERY_ROUTES.has(page);

  const currentProfile = getCurrentProfile(profile, session);
  const waitingForProfile =
    Boolean(session) && !currentProfile && !profileError;
  const authChecking =
    !isConfigured ||
    isLoading ||
    !navigationState?.key ||
    (Boolean(session) && (profileLoading || waitingForProfile));
  const onboarded = Boolean(currentProfile?.onboarding_completed_at);
  // Keep the protected routes unguarded until auth/profile settle so the
  // guard's redirect never sends an already-onboarded user to onboarding
  // while the initial session is still being restored. Once settled, home
  // and other app routes require a completed onboarding profile.
  const canAccessApp = authChecking || (Boolean(session) && onboarded);
  // Signed-out users hitting a protected route (e.g. /map) go to sign-in;
  // signed-in users who have not onboarded go to onboarding.
  const protectedRedirectTo = session ? "/onboarding" : "/sign-in";

  // Block the navigator until auth state settles AND the current route is
  // allowed for that state. This prevents any flash of the home/tabs pages
  // when signed out, or of home while onboarding is being resolved.
  let routeAllowed = true;
  if (!authChecking) {
    if (!session) {
      routeAllowed = inAuth || inCallback;
    } else if (!onboarded) {
      routeAllowed = inOnboarding || isRecoveryRoute;
    } else {
      routeAllowed = !(
        inOnboarding ||
        inCallback ||
        (inAuth && !isRecoveryRoute)
      );
    }
  }

  const showBootScreen = authChecking || !routeAllowed;
  // The tabs bar only lives on the four root pages. Every secondary page -
  // including pages nested in a tab's stack - gets the shell bar instead.
  const showBottomNav =
    Boolean(session) &&
    !showBootScreen &&
    getRouteKind(segments) === ROUTE_KIND.SECONDARY;
  // Only mount the drawer for the main authenticated app shell. Auth/onboarding
  // routes don't use it, and skipping it avoids drawer touch interception there.
  const showDrawer =
    Boolean(session) && !inAuth && !inCallback && !inOnboarding;

  const appShell = (
    <View style={styles.shell}>
      <View style={styles.navigator}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "none",
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          <Stack.Protected
            guard={canAccessApp}
            redirectTo={protectedRedirectTo}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="settings" />
          </Stack.Protected>
          <Stack.Screen name="(auth)" options={{ animation: "none" }} />
          <Stack.Screen
            name="onboarding"
            options={{ animation: "none" }}
          />
          <Stack.Screen name="auth-callback" />
        </Stack>
      </View>
      {showBottomNav ? <AppBottomNav /> : null}
    </View>
  );

  return (
    <>
      <RouteTransitionProvider>
        {showDrawer ? <AppDrawer>{appShell}</AppDrawer> : appShell}
      </RouteTransitionProvider>
      <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />
      {!showBootScreen ? <FloatingStepButton /> : null}
      <KitProvider scheme={theme.mode}>
        <Toaster position="top" duration={6000} offset={50} />
      </KitProvider>
      {showBootScreen ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.boot,
            { backgroundColor: theme.colors.background },
          ]}
        >
          {isLoading ||
          (Boolean(session) && (profileLoading || waitingForProfile)) ? (
            <>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text style={{ color: theme.colors.textMuted }}>
                Loading your account…
              </Text>
            </>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <AppProviders>
        <OverlayProvider>
          <RootNavigator />
        </OverlayProvider>
      </AppProviders>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  shell: {
    flex: 1,
  },
  navigator: {
    flex: 1,
  },
  boot: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    zIndex: 10,
  },
});
