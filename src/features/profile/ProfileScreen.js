import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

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
} from '../../components';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { formatDate } from '../../lib/dateFormat';
import { ACTIVE_ROUTE_STATUS } from '../active-routes/activeRouteMapping';
import { useFinishedRoutes } from '../active-routes/useActiveRoutes';
import {
  HISTORY_STATUS,
  useStepHistory,
} from '../analytics/useStepHistory';
import {
  formatNumber,
  summarizeMilestones,
} from '../analytics/stepHistory';
import { StepSourceBadge } from '../health/StepSourceBadge';
import { DAILY_STEP_GOAL } from '../health/walkingStats';
import { toLocalDateString } from '../health/validation';
import { openHealthConnectSettings } from '../health';
import { CONTINENTAL_US_MILES, summarizeJourney } from '../journey/journey';
import { useSavedRoutes } from '../saved-routes/useSavedRoutes';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { AchievementRail } from './AchievementRail';
import { AchievementSheet } from './AchievementSheet';
import { PersonalInfoSheet } from './PersonalInfoSheet';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileInfoSheet } from './ProfileInfoSheet';
import { MenuGroup, MenuRow } from './ProfileMenu';
import { useEarnedAchievements } from './useEarnedAchievements';
import { useProgression } from './useProgression';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/** Formats a timestamp as "Dec 22, 2026", shared by every member-since row. */
function formatMemberDate(value) {
  return formatDate(value);
}

function handleForUser(user, name) {
  const email = user?.email;

  if (email?.includes('@')) {
    const localPart = email.split('@')[0].replace(/[^a-z0-9._-]/gi, '');

    if (localPart) {
      return localPart;
    }
  }

  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20);
}

function formatCompactNumber(value) {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M`;
  }

  if (value >= 100000) {
    return `${Math.round(value / 1000)}K`;
  }

  return formatNumber(value);
}

function formatMiles(value) {
  return value >= 100 ? formatNumber(value) : value.toFixed(1);
}

function formatCount(value) {
  return formatNumber(value);
}

/** Subtle section entrance that respects the OS reduced-motion setting. */
function Reveal({ delay = 0, children, style }) {
  const reduceMotion = useReduceMotion();
  const progress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return undefined;
    }

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 420,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    });

    animation.start();

    return () => animation.stop();
  }, [delay, progress, reduceMotion]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [14, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Compact statistic card with an icon tile, animated value and label. */
function ProfileStat({
  icon,
  label,
  value,
  format,
  accent = 'primary',
  accessibilityValue,
  style,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${accessibilityValue ?? 'unavailable'}`}
      style={[
        styles.statCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      <View style={styles.statValueRow}>
        <Ionicons
          name={icon}
          size={13}
          color={
            accent === 'highlight' ? colors.primaryHighlight : colors.primary
          }
        />
        <AnimatedNumber
          value={value}
          format={format}
          style={styles.statValue}
          fromZeroOnMount
          numberOfLines={1}
        />
      </View>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

export function ProfileScreen() {
  const router = useRouter();
  const responsive = useResponsive();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const { user, profile, isLoading, isConfigured, isAdmin, signInWithGoogle, signOut } =
    useAuth();
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [selectedAchievement, setSelectedAchievement] = useState(null);

  const today = toLocalDateString();
  const history = useStepHistory(today, { refreshIntervalMs: false });
  const savedRoutes = useSavedRoutes(user?.id);
  const finishedRoutes = useFinishedRoutes(user?.id);

  const journey = useMemo(
    () =>
      summarizeJourney(history.days, {
        strideLengthMeters: profile?.stride_length_meters,
      }),
    [history.days, profile?.stride_length_meters],
  );
  const milestones = useMemo(
    () => summarizeMilestones(history.days, DAILY_STEP_GOAL),
    [history.days],
  );
  const completedJourneys = useMemo(() => {
    if (!finishedRoutes.data) {
      return null;
    }

    return finishedRoutes.data.filter(
      journeyItem => journeyItem.status === ACTIVE_ROUTE_STATUS.COMPLETED,
    ).length;
  }, [finishedRoutes.data]);
  // Earned achievements only, from user_achievements joined to their
  // definitions — the same query the unlock popup uses, so new awards
  // (and seen_at changes) refresh this section automatically.
  const earnedAchievementsQuery = useEarnedAchievements(user?.id);
  const achievements = earnedAchievementsQuery.data?.achievements ?? [];
  // Same shared progression query the avatar badge and drawer read.
  const progressionQuery = useProgression(user?.id);
  const progression = progressionQuery.data;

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
  const handle = user ? handleForUser(user, name) : null;
  const memberSinceDate = formatMemberDate(
    profile?.created_at ?? user?.created_at,
  );
  const memberSince = memberSinceDate
    ? `Member since ${memberSinceDate}`
    : null;
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const hasJourneyData = journey.trackedDays > 0;
  // Without Health Connect (or simulated steps), there are no walking totals
  // or coast-to-coast progress to show. Keep only the status/connect element.
  const hasStepSource =
    history.simulated ||
    history.status === HISTORY_STATUS.READY ||
    history.status === HISTORY_STATUS.LOADING ||
    history.status === HISTORY_STATUS.ERROR;
  const avatarSize = Math.min(
    96,
    Math.max(72, Math.round(responsive.width * 0.22)),
  );
  const statBasis = responsive.isCompact
    ? '47%'
    : responsive.isTabletUp
      ? '23%'
      : '31%';

  const savedRoutesDetail = user
    ? savedRoutes.data
      ? `${savedRoutes.data.length} ${
          savedRoutes.data.length === 1 ? 'route' : 'routes'
        } saved`
      : 'Reopen your planned journeys'
    : 'Sign in to save routes';

  return (
    <Screen
      scrollable
      contentContainerStyle={styles.screen}
      header={<AppHeader showAvatar={false} />}
    >

      <Reveal style={styles.hero}>
        <View style={styles.avatarWrap}>
          <ProfileAvatar
            avatar={profile?.avatar_url}
            name={name}
            size={avatarSize}
          />
          {user ? (
            <View
              style={[
                styles.presence,
                {
                  backgroundColor: colors.primaryHighlight,
                  borderColor: colors.background,
                },
              ]}
            />
          ) : null}
        </View>

        <Text
          style={[
            styles.heroName,
            { fontSize: responsive.font(fontSizes.xxl) },
          ]}
          numberOfLines={2}
        >
          {name}
        </Text>

        {handle ? (
          <Text style={styles.heroHandle} numberOfLines={2}>
            @{handle}
          </Text>
        ) : null}

        {profile?.bio ? (
          <Text
            style={[
              textStyles.caption,
              styles.heroBio,
              responsive.isCompact && { paddingHorizontal: 0 },
            ]}
            numberOfLines={3}
          >
            {profile.bio}
          </Text>
        ) : null}

        {milestones.trackedDays ? (
          <View style={styles.memberRow}>
            <Ionicons
              name="footsteps-outline"
              size={12}
              color={colors.textMuted}
            />
            <Text style={textStyles.caption}>
              {formatCompactNumber(milestones.totalSteps)} steps
            </Text>
            <Ionicons
              name="navigate-outline"
              size={12}
              color={colors.textMuted}
            />
            <Text style={textStyles.caption}>
              {formatCompactNumber(journey.miles)} mi
            </Text>
          </View>
        ) : null}

        {memberSince ? (
          <View style={styles.memberRow}>
            <Ionicons
              name="calendar-outline"
              size={12}
              color={colors.textMuted}
            />
            <Text style={textStyles.caption}>{memberSince}</Text>
          </View>
        ) : null}

        {user ? (
          <Button
            variant="secondary"
            size="sm"
            icon="create-outline"
            label="Edit profile"
            onPress={() => router.navigate('/profile/edit')}
            style={styles.editButton}
          />
        ) : null}
      </Reveal>

      {isLoading ? (
        <Reveal delay={40}>
          <Card>
            <LoadingState message="Loading your account…" inline />
          </Card>
        </Reveal>
      ) : !isConfigured ? (
        <Reveal delay={40}>
          <Card style={styles.stateCard}>
            <Text style={textStyles.subheading}>Supabase is not configured</Text>
            <Text style={textStyles.bodyMuted}>
              Add the public Supabase URL and publishable key to the app
              environment to enable sign-in.
            </Text>
          </Card>
        </Reveal>
      ) : !user ? (
        <Reveal delay={40}>
          <Card style={styles.stateCard}>
            <View
              style={[styles.stateIcon, { backgroundColor: colors.surfaceInset }]}
            >
              <Ionicons
                name="person-circle-outline"
                size={26}
                color={colors.primary}
              />
            </View>
            <Text style={textStyles.subheading}>Sign in to keep your journey</Text>
            <Text style={textStyles.bodyMuted}>
              Save routes, reopen them later, and keep your walking data tied to
              your account.
            </Text>
            <Button
              variant="secondary"
              icon="logo-google"
              label="Continue with Google"
              onPress={handleSignIn}
              loading={status === 'loading'}
              fullWidth
            />
            {status === 'cancelled' ? (
              <Text style={textStyles.caption}>Sign-in cancelled.</Text>
            ) : null}
            {error ? (
              <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
            ) : null}
            <Text style={textStyles.caption}>
              Authentication is handled by Google and Supabase. This app never
              stores your Google password.
            </Text>
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={80} style={styles.section}>
        {hasStepSource ? (
          <SectionHeading
            title="Your journey"
            description="Totals from your tracked walking history."
            action={
              history.simulated ? (
                <StepSourceBadge
                  simulated
                  canToggle
                  label="Simulated"
                  tone="warning"
                />
              ) : null
            }
          />
        ) : null}

        {hasStepSource ? (
          <View style={styles.statGrid}>
            <ProfileStat
              icon="footsteps"
              label="Total steps"
              value={milestones.trackedDays ? milestones.totalSteps : null}
              format={formatCompactNumber}
              accessibilityValue={
                milestones.trackedDays
                  ? `${formatNumber(milestones.totalSteps)} steps`
                  : undefined
              }
              style={{ flexBasis: statBasis }}
            />
            <ProfileStat
              icon="navigate"
              label="Miles walked"
              value={hasJourneyData ? journey.miles : null}
              format={formatMiles}
              accessibilityValue={
                hasJourneyData
                  ? `${formatMiles(journey.miles)} miles`
                  : undefined
              }
              style={{ flexBasis: statBasis }}
              accent="highlight"
            />
            <ProfileStat
              icon="flag"
              label="Completed journeys"
              value={completedJourneys}
              format={formatCount}
              accessibilityValue={
                completedJourneys === null
                  ? undefined
                  : `${completedJourneys} completed journeys`
              }
              style={{ flexBasis: statBasis }}
            />
          </View>
        ) : null}

        {history.status === HISTORY_STATUS.PERMISSION_REQUIRED ? (
          <View
            style={[styles.notice, { borderColor: colors.border }]}
          >
            <Ionicons name="link-outline" size={16} color={colors.primary} />
            <Text style={[textStyles.caption, styles.noticeText]}>
              Connect Health Connect to fill in your totals.
            </Text>
            <Button
              variant="ghost"
              size="sm"
              label="Connect"
              loading={history.connecting}
              onPress={history.requestPermission}
            />
            <Button
              variant="ghost"
              size="sm"
              label="Settings"
              onPress={() => openHealthConnectSettings().catch(() => {})}
            />
          </View>
        ) : history.status === HISTORY_STATUS.UNAVAILABLE ? (
          <Text style={textStyles.caption}>
            {history.message ?? 'Step history is unavailable on this device.'}
          </Text>
        ) : history.status === HISTORY_STATUS.ERROR ? (
          <Text style={[textStyles.caption, styles.errorText]}>
            {history.message ?? 'Could not read step history.'}
          </Text>
        ) : null}

        {hasStepSource ? (
          <Card
            variant="interactive"
            onPress={() => router.navigate('/progress')}
            style={styles.progressCard}
          >
            <View style={styles.progressHeader}>
              <View style={styles.progressTitleWrap}>
                <Text style={textStyles.overline}>Coast to coast</Text>
                <View style={styles.progressValueRow}>
                  <AnimatedNumber
                    value={hasJourneyData ? journey.miles : null}
                    format={formatMiles}
                    style={styles.progressValue}
                    fromZeroOnMount
                  />
                  <Text style={styles.progressUnit}>mi</Text>
                </View>
              </View>
              {hasJourneyData ? (
                <Badge
                  label={`${Math.round(journey.progress * 100)}%`}
                  tone="primary"
                />
              ) : null}
            </View>

            <ProgressBar
              value={journey.progress}
              accessibilityLabel="Journey progress"
              height={8}
              animate
            />

            <View style={styles.progressMeta}>
              <Text style={textStyles.caption}>
                {hasJourneyData
                  ? `${formatNumber(journey.remainingMiles)} mi to go`
                  : `Roughly ${formatNumber(CONTINENTAL_US_MILES)} miles across`}
              </Text>
              <View style={styles.progressLink}>
                <Text style={styles.progressLinkText}>View progress</Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={colors.primary}
                />
              </View>
            </View>
          </Card>
        ) : null}
      </Reveal>

      <Reveal delay={140} style={styles.section}>
        <SectionHeading
          title="Achievements"
          description="Achievements you've earned on your journey."
        />
        {user && earnedAchievementsQuery.isLoading ? (
          <LoadingState message="Loading your achievements…" inline />
        ) : user && earnedAchievementsQuery.isError ? (
          <Card style={styles.stateCard}>
            <Text style={textStyles.bodyMuted}>
              {earnedAchievementsQuery.error?.message ??
                'Could not load your achievements.'}
            </Text>
            <Button
              variant="secondary"
              size="sm"
              label="Try again"
              onPress={() => earnedAchievementsQuery.refetch()}
            />
          </Card>
        ) : (
          <AchievementRail
            achievements={achievements}
            onSelect={setSelectedAchievement}
          />
        )}
      </Reveal>

      <Reveal delay={200} style={styles.section}>
        <MenuGroup title="Account & preferences">
          {user ? (
            <MenuRow
              icon="stats-chart-outline"
              title="Player Level"
              detail={
                progression
                  ? `Level ${progression.currentLevel} · ${progression.totalExp} EXP`
                  : 'View your level and progress'
              }
              value="View Level"
              onPress={() => router.navigate('/profile/level')}
            />
          ) : null}
          <MenuRow
            icon="settings-outline"
            title="Settings"
            detail="Health Connect, map and appearance"
            onPress={() => router.navigate('/settings')}
          />
          <MenuRow
            icon="person-outline"
            title="Personal information"
            detail={user?.email ?? 'Name, photo and bio'}
            onPress={() => setSheet('personal')}
          />
          <MenuRow
            icon="bookmark-outline"
            title="Saved routes"
            detail={savedRoutesDetail}
            onPress={() => router.navigate('/saved-routes')}
          />
          <MenuRow
            icon="notifications-outline"
            title="Notifications"
            detail="Not available in this version"
            badge="Soon"
            disabled
          />
          <MenuRow
            icon="shield-checkmark-outline"
            title="Privacy & security"
            detail="Data, permissions and account"
            onPress={() => router.navigate('/profile/privacy')}
          />
        </MenuGroup>
      </Reveal>

      {isAdmin ? (
        <Reveal delay={230} style={styles.section}>
          <MenuGroup title="Admin">
            <MenuRow
              icon="cloud-upload-outline"
              title="Map Data Import"
              detail="Import a KML route as an official route"
              onPress={() => router.push('/import-map')}
            />
            <MenuRow
              icon="trophy-outline"
              title="Create Achievement"
              detail="Add a reusable achievement to the catalog"
              onPress={() => router.push('/achievements')}
            />
          </MenuGroup>
        </Reveal>
      ) : null}

      <Reveal delay={260} style={styles.section}>
        <MenuGroup title="Support & information">
          <MenuRow
            icon="help-circle-outline"
            title="Help & support"
            detail="Answers about steps, routes and sign-in"
            onPress={() => setSheet('help')}
          />
          <MenuRow
            icon="information-circle-outline"
            title="About Walk the World"
            detail="One step at a time"
            onPress={() => setSheet('about')}
          />
          {user ? (
            <MenuRow
              icon="log-out-outline"
              title="Sign out"
              destructive
              onPress={() => signOut()}
            />
          ) : null}
        </MenuGroup>
      </Reveal>

      <Text style={[textStyles.caption, styles.footer]}>
        Walk the World • {version}
      </Text>

      <ProfileInfoSheet
        visible={sheet === 'help' || sheet === 'about'}
        mode={sheet === 'about' ? 'about' : 'help'}
        onClose={() => setSheet(null)}
      />

      <PersonalInfoSheet
        visible={sheet === 'personal'}
        onClose={() => setSheet(null)}
        name={name}
        handle={handle}
        memberSinceDate={memberSinceDate}
        history={history}
        journey={journey}
        milestones={milestones}
        completedJourneys={completedJourneys}
        savedRoutesCount={savedRoutes.data?.length ?? 0}
      />

      <AchievementSheet
        achievement={selectedAchievement}
        onClose={() => setSelectedAchievement(null)}
      />
    </Screen>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    screen: {
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
      paddingBottom: spacing.xxl,
    },
    hero: {
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.lg,
    },
    avatarWrap: {
      marginBottom: spacing.sm,
    },
    presence: {
      position: 'absolute',
      right: 4,
      top: 4,
      width: 16,
      height: 16,
      borderRadius: 8,
      borderWidth: 3,
    },
    heroName: {
      fontSize: fontSizes.xxl,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
      textAlign: 'center',
    },
    heroHandle: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
      color: colors.primary,
    },
    heroBio: {
      marginTop: spacing.xs,
      paddingHorizontal: spacing.lg,
      textAlign: 'center',
    },
    memberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    editButton: {
      marginTop: spacing.md,
    },
    stateCard: {
      marginTop: spacing.lg,
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    stateIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorText: {
      color: colors.error,
    },
    section: {
      marginTop: spacing.xl,
      gap: spacing.md,
    },
    footer: {
      marginTop: spacing.xl,
      textAlign: 'center',
    },
    statGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    statCard: {
      flexGrow: 1,
      minWidth: 0,
      gap: spacing.xs,
      padding: spacing.md - 4,
      borderRadius: radii.lg,
      borderWidth: 1,
    },
    statValueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minWidth: 0,
    },
    statValue: {
      flexShrink: 1,
      fontSize: fontSizes.xl,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.3,
      color: colors.text,
    },
    statLabel: {
      fontSize: fontSizes.xs,
      lineHeight: 16,
      color: colors.textMuted,
    },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
    },
    noticeText: {
      flex: 1,
    },
    progressCard: {
      gap: spacing.sm,
    },
    progressHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    progressTitleWrap: {
      gap: 2,
      flexShrink: 1,
    },
    progressValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.xs,
    },
    progressValue: {
      fontSize: fontSizes.xxl - 2,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
      color: colors.text,
    },
    progressUnit: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
      color: colors.textMuted,
    },
    progressMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    progressLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    progressLinkText: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
      color: colors.primary,
    },
  });
