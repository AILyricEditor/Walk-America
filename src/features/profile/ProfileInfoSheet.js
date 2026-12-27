import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet, Badge, Button } from '../../components';
import { Brand } from '../../components/Brand';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

const HELP_TOPICS = [
  {
    icon: 'footsteps-outline',
    title: 'Steps & distance',
    body: 'Steps come from Health Connect on Android. Distance is estimated from your step count using an average walking stride.',
  },
  {
    icon: 'map-outline',
    title: 'Journey progress',
    body: 'Each journey is measured from the steps recorded since it started. Progress shows your full walking history.',
  },
  {
    icon: 'bookmark-outline',
    title: 'Saved routes',
    body: 'Saved routes and journeys are tied to your account and sync through Supabase.',
  },
  {
    icon: 'person-outline',
    title: 'Profile & avatar',
    body: 'Change your display name, bio and avatar anytime from Edit profile.',
  },
  {
    icon: 'logo-google',
    title: 'Sign-in',
    body: 'Google sign-in is handled by Google and Supabase. Walk the World never sees your Google password.',
  },
];

const ABOUT_FACTS = [
  {
    icon: 'footsteps-outline',
    title: 'Steps from Health Connect',
    body: 'On Android, daily step totals are read from Health Connect.',
  },
  {
    icon: 'navigate-outline',
    title: 'Distance from your stride',
    body: 'Distance is estimated from your step count using an average walking stride.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Your data stays yours',
    body: 'Step data is read on this device. Saved routes and sign-in live in your own Supabase account.',
  },
];

function InfoRow({ icon, title, body }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.infoRow}>
      <View style={[styles.infoIcon, { backgroundColor: colors.surfaceInset }]}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={styles.infoText}>
        <Text style={textStyles.label}>{title}</Text>
        <Text style={textStyles.caption}>{body}</Text>
      </View>
    </View>
  );
}

/**
 * Bottom sheet with the app's real help topics or its about details. Opened
 * from the Support & information rows on the profile screen.
 */
export function ProfileInfoSheet({ visible, mode = 'help', onClose }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const isAbout = mode === 'about';

  const openSettings = () => {
    onClose?.();
    router.navigate('/settings');
  };

  return (
    <AppBottomSheet
      open={visible}
      onClose={onClose}
      title={isAbout ? 'About Walk the World' : 'Help & support'}
      bottomInset={insets.bottom}
    >
      {isAbout ? (
        <View style={styles.about}>
          <Brand />
          <Badge label={`Version ${version}`} tone="primary" />
          <Text style={textStyles.bodyMuted}>
            Walk the World turns your daily steps into a journey across the
            globe - one walk at a time.
          </Text>
          {ABOUT_FACTS.map(fact => (
            <InfoRow key={fact.title} {...fact} />
          ))}
        </View>
      ) : (
        <View style={styles.help}>
          {HELP_TOPICS.map(topic => (
            <InfoRow key={topic.title} {...topic} />
          ))}
          <Button
            variant="secondary"
            label="Open walking settings"
            icon="settings-outline"
            onPress={openSettings}
            style={styles.helpAction}
          />
        </View>
      )}
    </AppBottomSheet>
  );
}

const createStyles = () =>
  StyleSheet.create({
    about: {
      gap: spacing.md,
      alignItems: 'flex-start',
    },
    help: {
      gap: spacing.md,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    infoIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoText: {
      flex: 1,
      gap: 2,
    },
    helpAction: {
      alignSelf: 'flex-start',
      marginTop: spacing.xs,
    },
  });
