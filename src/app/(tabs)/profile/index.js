import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppHeader,
  Badge,
  Button,
  Card,
  LoadingState,
  ProgressBar,
  Screen,
  SectionHeading,
  StatCard,
} from '../../../components';
import { HISTORY_STATUS, useStepHistory } from '../../../features/analytics/useStepHistory';
import { useWalkingStats, WALKING_STATUS } from '../../../features/health/useWalkingStats';
import {
  formatMiles,
  stepsToMiles,
} from '../../../features/health/walkingStats';
import { toLocalDateString } from '../../../features/health/validation';
import { CONTINENTAL_US_MILES, summarizeJourney } from '../../../features/journey/journey';
import { ProfileAvatar } from '../../../features/profile/ProfileAvatar';
import { useSavedRoutes } from '../../../features/saved-routes/useSavedRoutes';
import { useAuth } from '../../../providers/AuthProvider';
import { useTheme, useThemedStyles } from '../../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../../theme';

function formatNumber(value) {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default function ProfileScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { buttons, colors, textStyles } = theme;  const styles = useThemedStyles(createStyles);
  const { user, profile, isLoading, isConfigured, signInWithGoogle, signOut } =
    useAuth();
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const today = toLocalDateString();
  const stats = useWalkingStats(today);
  const history = useStepHistory(today, {
    enabled: stats.status === WALKING_STATUS.READY,
    refreshIntervalMs: false,
  });
  const savedRoutes = useSavedRoutes(user?.id);
  const journey = useMemo(() => summarizeJourney(history.days), [history.days]);
  const hasJourneyData = journey.trackedDays > 0;
  const savedCount = savedRoutes.data?.length ?? null;

  const handleSignIn = useCallback(async () => {
    setStatus('loading');
    setError(null);

    try {
      const result = await signInWithGoogle();
      setStatus(result?.status === 'cancelled' ? 'cancelled' : 'idle');
    } catch (signInError) {
      setError(signInError.message ?? 'Google sign-in failed.');
      setStatus('error');
    }
  }, [signInWithGoogle]);

  const name =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Walker';

  let accountContent;

  if (isLoading) {
    accountContent = <LoadingState message="Loading your account…" inline />;
  } else if (!isConfigured) {
    accountContent = (
      <>
        <Text style={textStyles.subheading}>Supabase is not configured</Text>
        <Text style={textStyles.bodyMuted}>
          Add the public Supabase URL and publishable key to the app environment to
          enable sign-in.
        </Text>
      </>
    );
  } else if (user) {
    accountContent = (
      <>
        <View style={styles.accountRow}>
          <ProfileAvatar
            avatar={profile?.avatar_url}
            name={name}
            size={48}
          />
          <View style={styles.accountText}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {user.email ? (
              <Text style={textStyles.caption} numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
            {profile?.bio ? (
              <Text style={textStyles.caption} numberOfLines={2}>
                {profile.bio}
              </Text>
            ) : null}
          </View>
          <Badge label="Signed in" tone="success" dot />
        </View>

        <Text style={textStyles.caption}>
          Your saved routes and walking history are tied to this account.
        </Text>

        <Button
          variant="secondary"
          label="Sign out"
          icon="log-out-outline"
          onPress={() => signOut()}
          style={styles.accountAction}
        />
      </>
    );
  } else {
    accountContent = (
      <>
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
          <Ionicons name="logo-google" size={18} color={colors.text} />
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
      </>
    );
  }

  return (
    <Screen scrollable contentContainerStyle={styles.screen}>
      <AppHeader />

      <Card style={styles.accountCard}>{accountContent}</Card>

      <View style={styles.section}>
        <SectionHeading
          title="This week"
          description="Activity from Health Connect."
        />
        <View style={styles.statGrid}>
          <StatCard
            icon="footsteps-outline"
            label="Steps today"
            value={stats.steps === null ? '--' : formatNumber(stats.steps ?? 0)}
          />
          <StatCard
            icon="navigate-outline"
            label="Distance today"
            value={
              stats.steps === null
                ? '--'
                : formatMiles(stepsToMiles(stats.steps ?? 0))
            }
          />
          <StatCard
            icon="calendar-outline"
            label="Steps this week"
            value={stats.weekTotal === null ? '--' : formatNumber(stats.weekTotal)}
          />
          <StatCard
            icon="flame-outline"
            label="Current streak"
            value={
              stats.streak === null
                ? '--'
                : `${stats.streak} ${stats.streak === 1 ? 'day' : 'days'}`
            }
            accent="highlight"
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeading
          title="Overall journey"
          description={`Coast to coast is roughly ${formatNumber(CONTINENTAL_US_MILES)} miles.`}
        />
        <Card style={styles.journeyCard}>
          {hasJourneyData ? (
            <>
              <View style={styles.journeyRow}>
                <View style={styles.journeyValueRow}>
                  <AnimatedNumber
                    value={journey.miles}
                    style={styles.journeyValue}
                  />
                  <Text style={styles.journeyUnit}>mi</Text>
                </View>
                <Badge
                  label={`${Math.round(journey.progress * 100)}%`}
                  tone="primary"
                />
              </View>
              <ProgressBar
                value={journey.progress}
                accessibilityLabel="Journey progress"
                height={8}
                animate
              />
              <View style={styles.journeyMeta}>
                <Text style={textStyles.caption}>
                  {journey.trackedDays} tracked days
                </Text>
                <Text style={textStyles.caption}>
                  {formatNumber(journey.remainingMiles)} mi remaining
                </Text>
              </View>
            </>
          ) : (
            <Text style={textStyles.bodyMuted}>
              {stats.status === WALKING_STATUS.UNAVAILABLE
                ? 'Health Connect is only available in the Android app, so journey distance cannot be measured here.'
                : stats.status === WALKING_STATUS.PERMISSION_REQUIRED
                  ? 'Connect Health Connect in Settings to measure your journey.'
                  : 'Tracked step days will measure your journey across the country.'}
            </Text>
          )}
          <Button
            variant="ghost"
            compact
            label="View progress"
            icon="stats-chart-outline"
            onPress={() => router.navigate('/progress')}
            style={styles.journeyLink}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Saved routes" />
        <Card variant="interactive" onPress={() => router.navigate('/saved-routes')}>
          <View style={styles.linkRow}>
            <View style={styles.iconBadge}>
              <Ionicons name="bookmark-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.linkText}>
              <Text style={textStyles.subheading}>Saved routes</Text>
              <Text style={textStyles.caption}>
                {user
                  ? savedCount === null
                    ? 'Reopen your planned journeys.'
                    : `${savedCount} ${savedCount === 1 ? 'route' : 'routes'} saved.`
                  : 'Sign in to save and reopen routes.'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </View>
        </Card>

        <Card variant="interactive" onPress={() => router.navigate('/settings')}>
          <View style={styles.linkRow}>
            <View style={styles.iconBadge}>
              <Ionicons name="settings-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.linkText}>
              <Text style={textStyles.subheading}>Settings</Text>
              <Text style={textStyles.caption}>
                Appearance, map preferences, and account.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </View>
        </Card>
      </View>

      <Text style={styles.version}>
        Walk Across America · v{Constants.expoConfig?.version ?? '1.0.0'}
      </Text>
    </Screen>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    screen: {
      paddingBottom: spacing.xxl,
    },
    accountCard: {
      marginTop: spacing.xl,
      gap: spacing.md,
    },
    accountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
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
    accountAction: {
      alignSelf: 'flex-start',
    },
    googleButton: {
      backgroundColor: colors.surfaceElevated,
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
    section: {
      marginTop: spacing.xl,
      gap: spacing.md,
    },
    statGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    journeyCard: {
      gap: spacing.sm,
    },
    journeyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    journeyValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 4,
    },
    journeyValue: {
      fontSize: fontSizes.xxl,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
    },
    journeyUnit: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.medium,
      color: colors.textMuted,
    },
    journeyMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    journeyLink: {
      alignSelf: 'flex-start',
    },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    linkText: {
      flex: 1,
      gap: 2,
    },
    version: {
      marginTop: spacing.xl,
      textAlign: 'center',
      fontSize: fontSizes.xs,
      color: colors.textDisabled,
    },
  });
