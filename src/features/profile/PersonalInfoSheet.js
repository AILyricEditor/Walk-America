import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet, Button } from '../../components';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { formatNumber } from '../analytics/stepHistory';
import { HISTORY_STATUS } from '../analytics/useStepHistory';
import { StepSourceBadge } from '../health/StepSourceBadge';
import { openHealthConnectSettings } from '../health';
import { useAuth } from '../../providers/AuthProvider';
import { ProfileAvatar } from './ProfileAvatar';

const PROVIDER_LABELS = {
  google: 'Google',
  email: 'Email and password',
  apple: 'Apple',
};

function InfoRow({ icon, label, value, children }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: colors.surfaceInset }]}>
        <Ionicons name={icon} size={16} color={colors.primary} />
      </View>
      <View style={styles.rowText}>
        <Text style={textStyles.caption}>{label}</Text>
        {children ?? (
          <Text style={styles.rowValue} selectable numberOfLines={3}>
            {value}
          </Text>
        )}
      </View>
    </View>
  );
}

function Section({ title, children }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.section}>
      <Text style={textStyles.overline}>{title}</Text>
      {children}
    </View>
  );
}

/**
 * Bottom sheet with the signed-in user's account details and the walking
 * data behind their Health Connect connection. Opened from the Personal
 * information row on the profile screen.
 */
export function PersonalInfoSheet({
  visible,
  onClose,
  name,
  handle,
  memberSinceDate,
  history,
  journey,
  milestones,
  completedJourneys,
  savedRoutesCount,
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile } = useAuth();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  const provider =
    PROVIDER_LABELS[user?.app_metadata?.provider] ??
    user?.app_metadata?.provider ??
    'Not signed in';
  const canConnect =
    history.status === HISTORY_STATUS.PERMISSION_REQUIRED && !history.simulated;

  return (
    <AppBottomSheet
      open={visible}
      onClose={onClose}
      title="Personal information"
      subtitle="Your account and walking data"
      bottomInset={insets.bottom}
    >
      <View style={styles.content}>
        <View style={styles.hero}>
          <ProfileAvatar avatar={profile?.avatar_url} name={name} size={64} />
          <View style={styles.heroText}>
            <Text style={styles.heroName} numberOfLines={2}>
              {name}
            </Text>
            {handle ? (
              <Text style={styles.heroHandle} numberOfLines={1}>
                @{handle}
              </Text>
            ) : null}
          </View>
        </View>

        <Section title="Account">
          <InfoRow icon="person-outline" label="Display name" value={name} />
          <InfoRow
            icon="mail-outline"
            label="Email"
            value={user?.email ?? 'Not available'}
          />
          {handle ? (
            <InfoRow icon="at-outline" label="Username" value={`@${handle}`} />
          ) : null}
          <InfoRow icon="key-outline" label="Sign-in method" value={provider} />
          <InfoRow
            icon="calendar-outline"
            label="Member since"
            value={memberSinceDate ?? 'Not available'}
          />
          {profile?.bio ? (
            <InfoRow icon="document-text-outline" label="Bio" value={profile.bio} />
          ) : null}
        </Section>

        <Section title="Statistics">
          <InfoRow
            icon="bookmark-outline"
            label="Saved routes"
            value={formatNumber(savedRoutesCount)}
          />
          <InfoRow
            icon="flag-outline"
            label="Completed journeys"
            value={formatNumber(completedJourneys ?? 0)}
          />
        </Section>

        <Section title="Health Connect">
          {history.simulated ? (
            <InfoRow icon="heart-outline" label="Status">
              <StepSourceBadge
                simulated
                canToggle
                label="Simulated"
                tone="warning"
              />
            </InfoRow>
          ) : null}
          <InfoRow
            icon="analytics-outline"
            label="Step source"
            value={history.simulated ? 'Simulated steps' : 'Health Connect'}
          />
          <InfoRow
            icon="today-outline"
            label="Tracked days"
            value={formatNumber(milestones.trackedDays)}
          />
          <InfoRow
            icon="footsteps-outline"
            label="Steps recorded"
            value={formatNumber(milestones.totalSteps)}
          />
          <InfoRow
            icon="navigate-outline"
            label="Distance walked"
            value={`${journey.miles.toFixed(1)} mi`}
          />
          {history.message ? (
            <Text style={[textStyles.caption, styles.note]}>
              {history.message}
            </Text>
          ) : null}

          {history.connectError ? (
            <Text style={[textStyles.caption, styles.errorText]}>
              {history.connectError}
            </Text>
          ) : null}

          {canConnect ? (<>
            <Button
              variant="secondary"
              size="sm"
              icon="link-outline"
              label={history.connecting ? 'Connecting…' : 'Connect Health Connect'}
              loading={history.connecting}
              onPress={history.requestPermission}
            />
            <Button
              variant="ghost"
              size="sm"
              icon="settings-outline"
              label="Open settings"
              onPress={() => openHealthConnectSettings().catch((error) => { console.warn('openHealthConnectSettings failed', error); })}
            />
          </>
          ) : null}
        </Section>

        <Button
          icon="create-outline"
          label="Edit profile"
          onPress={() => {
            onClose();
            router.navigate('/profile/edit');
          }}
        />
      </View>
    </AppBottomSheet>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    content: {
      gap: spacing.lg,
      paddingBottom: spacing.sm,
    },
    hero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    heroText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    heroName: {
      fontSize: responsive.font(fontSizes.xl),
      fontWeight: fontWeights.bold,
      letterSpacing: -0.3,
      color: colors.text,
    },
    heroHandle: {
      fontSize: responsive.font(fontSizes.sm),
      fontWeight: fontWeights.medium,
      color: colors.primary,
    },
    section: {
      gap: spacing.sm + 2,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm + 2,
    },
    rowIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    rowValue: {
      fontSize: responsive.font(fontSizes.sm),
      fontWeight: fontWeights.medium,
      color: colors.text,
    },
    note: {
      paddingLeft: 30 + spacing.sm + 2,
    },
    errorText: {
      paddingLeft: 30 + spacing.sm + 2,
      color: colors.error,
    },
  });
