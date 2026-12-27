import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  LoadingState,
  Screen,
  SectionHeading,
} from '../../components';
import { useAuth } from '../../providers/AuthProvider';
import { useSectionBack } from '../../hooks/useSectionBack';
import { formatDateTime } from '../../lib/dateFormat';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { getAuthErrorMessage } from '../auth/errors';
import { signOutEverywhere } from '../auth/authApi';
import {
  getPermissionStatus as getHealthPermissionStatus,
  isAvailable as isHealthAvailable,
  openHealthConnectSettings,
  requestStepsPermission,
} from '../health/health';
import {
  getLocationPermissionStatus,
  openLocationSettings,
  requestLocationPermission,
} from '../map/location';
import { MenuGroup, MenuRow } from '../profile/ProfileMenu';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { DataExportDialog } from './DataExportDialog';
import { DeleteAccountDialog } from './DeleteAccountDialog';

const LOCATION_BADGES = {
  checking: { label: 'Checking', tone: 'neutral' },
  granted: { label: 'Allowed', tone: 'success' },
  denied: { label: 'Blocked', tone: 'warning' },
  undetermined: { label: 'Not requested', tone: 'neutral' },
  unavailable: { label: 'Unavailable', tone: 'neutral' },
  unknown: { label: 'Unknown', tone: 'neutral' },
};

const HEALTH_BADGES = {
  checking: { label: 'Checking', tone: 'neutral' },
  connected: { label: 'Connected', tone: 'success' },
  disconnected: { label: 'Not connected', tone: 'warning' },
  unavailable: { label: 'Unavailable', tone: 'neutral' },
};

function platformLabel() {
  if (Platform.OS === 'android') {
    return 'Android app';
  }

  if (Platform.OS === 'ios') {
    return 'iOS app';
  }

  if (Platform.OS === 'web') {
    return 'Web browser';
  }

  return 'This device';
}

/** Icon + title + status row used by the privacy permission cards. */
function PermissionRow({
  icon,
  title,
  description,
  badge,
  actionLabel,
  actionLoading = false,
  onAction,
  error,
  note,
  children,
}) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.permissionBlock}>
      <View style={styles.permissionHeader}>
        <View style={[styles.iconTile, { backgroundColor: colors.surfaceInset }]}>
          <Ionicons name={icon} size={18} color={colors.primary} />
        </View>
        <View style={styles.permissionText}>
          <View style={styles.permissionTitleRow}>
            <Text style={styles.permissionTitle}>{title}</Text>
            <Badge label={badge.label} tone={badge.tone} dot />
          </View>
          <Text style={textStyles.caption}>{description}</Text>
        </View>
      </View>

      {children}

      {error ? (
        <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
      ) : null}

      {note ? (
        <Text style={textStyles.caption}>{note}</Text>
      ) : null}

      {actionLabel ? (
        <Button
          variant="secondary"
          size="sm"
          label={actionLabel}
          loading={actionLoading}
          disabled={actionLoading}
          onPress={onAction}
          style={styles.alignStart}
        />
      ) : null}
    </View>
  );
}

export function PrivacySecurityScreen() {
  const router = useRouter();
  const { user, session, isLoading, isConfigured } = useAuth();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  const [location, setLocation] = useState({
    status: 'checking',
    canAskAgain: true,
    busy: false,
    error: null,
  });
  const [health, setHealth] = useState({
    availability: 'checking',
    message: null,
    granted: false,
    busy: false,
    error: null,
  });
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(null);

  const goBack = useSectionBack();

  const refreshLocation = useCallback(async () => {
    try {
      const result = await getLocationPermissionStatus();
      setLocation(current => ({ ...current, ...result, error: null }));
    } catch (error) {
      setLocation(current => ({
        ...current,
        status: 'unavailable',
        error: error.message ?? null,
      }));
    }
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const availability = await isHealthAvailable();

      if (!availability.available) {
        setHealth(current => ({
          ...current,
          availability: 'unavailable',
          message: availability.message,
          granted: false,
        }));
        return;
      }

      const permission = await getHealthPermissionStatus();
      setHealth(current => ({
        ...current,
        availability: 'ready',
        message: null,
        granted: Boolean(permission.granted),
        error: null,
      }));
    } catch (error) {
      setHealth(current => ({
        ...current,
        availability: 'unavailable',
        message: error.message ?? 'Could not check Health Connect.',
        granted: false,
      }));
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setExportOpen(false);
      setDeleteOpen(false);
      setSessionsOpen(false);
    }
  }, [user]);

  useEffect(() => {
    refreshLocation();
    refreshHealth();

    // Permission can change while the app is in the system settings.
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refreshLocation();
        refreshHealth();
      }
    });

    return () => subscription.remove();
  }, [refreshHealth, refreshLocation]);

  const handleLocationAction = async () => {
    if (location.busy) {
      return;
    }

    setLocation(current => ({ ...current, error: null }));

    if (location.status === 'granted' || location.canAskAgain === false) {
      const opened = await openLocationSettings();

      if (!opened) {
        setLocation(current => ({
          ...current,
          error:
            Platform.OS === 'web'
              ? 'Location access is controlled by your browser. Change it in your browser’s site settings.'
              : 'Could not open settings. Enable location for Walk the World in your device settings.',
        }));
      }
      return;
    }

    setLocation(current => ({ ...current, busy: true }));

    try {
      const result = await requestLocationPermission();
      setLocation(current => ({ ...current, ...result, busy: false }));
    } catch (error) {
      setLocation(current => ({
        ...current,
        busy: false,
        error: error.message ?? 'Could not request location access.',
      }));
    }
  };

  const handleHealthAction = async () => {
    if (health.busy || health.availability !== 'ready') {
      return;
    }

    setHealth(current => ({ ...current, busy: true, error: null }));

    try {
      if (health.granted) {
        try {
          await openHealthConnectSettings();
        } catch {
          throw new Error(
            'Could not open Health Connect settings. Open the Health Connect app on your device to manage access.',
          );
        }
      } else {
        const result = await requestStepsPermission();
        setHealth(current => ({ ...current, granted: Boolean(result.granted) }));
      }
    } catch (error) {
      setHealth(current => ({
        ...current,
        error: error.message ?? 'Could not open Health Connect.',
      }));
    } finally {
      setHealth(current => ({ ...current, busy: false }));
    }
  };

  const handleSignOutEverywhere = async () => {
    if (signingOut) {
      return;
    }

    setSigningOut(true);
    setSignOutError(null);

    try {
      await signOutEverywhere();
      setSessionsOpen(false);
      router.replace('/sign-in');
    } catch (error) {
      setSignOutError(
        getAuthErrorMessage(error, 'Could not sign out of every session.'),
      );
    } finally {
      setSigningOut(false);
    }
  };

  const locationBadge =
    LOCATION_BADGES[location.status] ?? LOCATION_BADGES.unknown;
  const locationActionLabel =
    location.status === 'checking'
      ? null
      : location.status === 'granted' || location.canAskAgain === false
        ? 'Open settings'
        : 'Allow location';
  const healthBadge =
    HEALTH_BADGES[
      health.availability === 'ready'
        ? health.granted
          ? 'connected'
          : 'disconnected'
        : health.availability
    ] ?? HEALTH_BADGES.checking;
  const healthActionLabel =
    health.availability === 'ready'
      ? health.granted
        ? 'Manage access'
        : 'Connect'
      : null;
  const lastSignIn = formatDateTime(session?.user?.last_sign_in_at);
  const device = platformLabel();

  return (
    <Screen
      scrollable
      contentContainerStyle={styles.screen}
      header={<AppHeader onBack={goBack} />}
    >

      {isLoading ? (
        <Card style={styles.stateCard}>
          <LoadingState message="Loading your account…" inline />
        </Card>
      ) : !isConfigured ? (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Supabase is not configured</Text>
          <Text style={textStyles.bodyMuted}>
            Account security and data controls need the public Supabase URL and
            publishable key.
          </Text>
        </Card>
      ) : !user ? (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>
            Sign in to manage privacy &amp; security
          </Text>
          <Text style={textStyles.bodyMuted}>
            Password, email and data controls are tied to your account.
          </Text>
          <Button
            variant="secondary"
            icon="person-outline"
            label="Go to sign in"
            onPress={() => router.navigate('/profile')}
            style={styles.alignStart}
          />
        </Card>
      ) : (
        <>
          <MenuGroup
            title="Account security"
            description="Passwords, email and signed-in sessions."
            style={styles.menuSection}
          >
            <MenuRow
              icon="key-outline"
              title="Change password"
              detail="Choose a new password for your account"
              onPress={() => router.navigate('/profile/change-password')}
            />
            <MenuRow
              icon="mail-outline"
              title="Change email address"
              detail={user.email ?? 'No email on file'}
              badge={user.new_email ? 'Pending' : undefined}
              onPress={() => router.navigate('/profile/change-email')}
            />
            <MenuRow
              icon="phone-portrait-outline"
              title="Active sessions"
              detail={`${device} · sign out everywhere`}
              onPress={() => {
                setSignOutError(null);
                setSessionsOpen(true);
              }}
            />
          </MenuGroup>

          <View style={styles.section}>
            <SectionHeading
              title="Privacy controls"
              description="Permissions and how your walking data is used."
            />

            <Card style={styles.groupCard}>
              <PermissionRow
                icon="navigate-outline"
                title="Location permissions"
                description="Used only to center the map on your position. Walk the World does not store where you are."
                badge={locationBadge}
                actionLabel={locationActionLabel}
                actionLoading={location.busy}
                onAction={handleLocationAction}
                error={location.error}
              />

              <Divider style={styles.insetDivider} />

              <PermissionRow
                icon="heart-outline"
                title="Walking data privacy"
                description="Step counts come from Health Connect when it is available."
                badge={healthBadge}
                actionLabel={healthActionLabel}
                actionLoading={health.busy}
                onAction={handleHealthAction}
                error={health.error}
                note={health.message}
              >
                <View
                  style={[
                    styles.dataFacts,
                    { backgroundColor: colors.surfaceInset },
                  ]}
                >
                  <View style={styles.factRow}>
                    <Ionicons
                      name="phone-portrait-outline"
                      size={14}
                      color={colors.textMuted}
                    />
                    <Text style={[textStyles.caption, styles.factText]}>
                      On this device: step counts come from Health Connect, or
                      from the simulation setting when Health Connect is
                      unavailable. They are used to estimate distance and
                      journey progress.
                    </Text>
                  </View>
                  <View style={styles.factRow}>
                    <Ionicons
                      name="cloud-outline"
                      size={14}
                      color={colors.textMuted}
                    />
                    <Text style={[textStyles.caption, styles.factText]}>
                      In your account: profile details, avatar, saved routes and
                      journey records. Raw step history is never uploaded.
                    </Text>
                  </View>
                </View>
              </PermissionRow>
            </Card>
          </View>

          <MenuGroup
            title="Your data"
            description="A copy of what your account stores."
            style={styles.menuSection}
          >
            <MenuRow
              icon="download-outline"
              title="Download my data"
              detail="JSON export of your profile, routes and journeys"
              onPress={() => setExportOpen(true)}
            />
          </MenuGroup>

          <View style={styles.section}>
            <SectionHeading
              title="Danger zone"
              description="Destructive actions that cannot be undone."
            />
            <Card style={[styles.dangerCard, { borderColor: colors.destructiveText }]}>
              <View style={styles.permissionHeader}>
                <View
                  style={[
                    styles.iconTile,
                    { backgroundColor: colors.destructiveSurface },
                  ]}
                >
                  <Ionicons
                    name="warning-outline"
                    size={18}
                    color={colors.destructiveText}
                  />
                </View>
                <View style={styles.permissionText}>
                  <Text
                    style={[
                      styles.permissionTitle,
                      { color: colors.destructiveText },
                    ]}
                  >
                    Delete account
                  </Text>
                  <Text style={textStyles.caption}>
                    Permanently removes your account, saved routes and journey
                    history. Step history stays in Health Connect on your device.
                  </Text>
                </View>
              </View>
              <Button
                variant="destructive"
                size="sm"
                icon="trash-outline"
                label="Delete account"
                onPress={() => setDeleteOpen(true)}
                style={styles.alignStart}
              />
            </Card>
          </View>
        </>
      )}

      <DataExportDialog
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
      />

      <DeleteAccountDialog
        visible={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onDeleted={() => {
          setDeleteOpen(false);
          router.replace('/sign-in');
        }}
      />

      <ConfirmActionDialog
        visible={sessionsOpen}
        title="Active sessions"
        description="Only this device can be shown, but you can end every session at once."
        confirmLabel="Sign out everywhere"
        tone="destructive"
        pending={signingOut}
        error={signOutError}
        onCancel={() => {
          if (!signingOut) {
            setSessionsOpen(false);
          }
        }}
        onConfirm={handleSignOutEverywhere}
      >
        <View
          style={[styles.sessionBox, { backgroundColor: colors.surfaceInset }]}
        >
          <View style={styles.sessionRow}>
            <Ionicons
              name="phone-portrait-outline"
              size={16}
              color={colors.primary}
            />
            <Text style={[textStyles.body, styles.sessionText]} numberOfLines={2}>
              {device}
            </Text>
            <Badge label="Active" tone="success" dot />
          </View>
          <Text style={textStyles.caption} numberOfLines={2}>
            {user?.email ?? 'Signed in'}
          </Text>
          {lastSignIn ? (
            <Text style={textStyles.caption}>Last sign-in: {lastSignIn}</Text>
          ) : null}
        </View>
        <Text style={textStyles.caption}>
          Supabase does not expose a list of your other devices to the app, so
          they cannot be shown here. Signing out everywhere revokes every
          session, including this one, and you will need to sign in again.
        </Text>
      </ConfirmActionDialog>
    </Screen>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    screen: {
      width: '100%',
      maxWidth: responsive.contentMaxWidth,
      alignSelf: 'center',
      paddingBottom: spacing.xxl,
    },
    section: {
      marginTop: responsive.sectionGap,
      gap: spacing.md,
    },
    menuSection: {
      marginTop: responsive.sectionGap,
    },
    stateCard: {
      marginTop: spacing.lg,
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    groupCard: {
      padding: 0,
      overflow: 'hidden',
    },
    permissionBlock: {
      padding: responsive.cardPadding,
      gap: spacing.sm,
    },
    permissionHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    permissionText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    permissionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    permissionTitle: {
      flexShrink: 1,
      fontSize: responsive.font(fontSizes.md),
      fontWeight: fontWeights.medium,
      color: colors.text,
    },
    iconTile: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    insetDivider: {
      marginLeft: responsive.cardPadding + 36 + spacing.md,
    },
    dataFacts: {
      gap: spacing.xs,
      padding: spacing.sm,
      borderRadius: 8,
    },
    factRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    factText: {
      flex: 1,
    },
    errorText: {
      color: colors.error,
    },
    alignStart: {
      alignSelf: 'flex-start',
    },
    dangerCard: {
      borderWidth: 1,
      gap: spacing.md,
    },
    sessionBox: {
      gap: spacing.xs,
      padding: spacing.sm,
      borderRadius: 8,
    },
    sessionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    sessionText: {
      flex: 1,
      minWidth: 0,
    },
  });
