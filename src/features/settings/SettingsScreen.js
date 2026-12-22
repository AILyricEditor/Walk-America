import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  Screen,
  SectionHeading,
} from '../../components';
import { HealthConnectCard } from '../health/HealthConnectCard';
import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import { useMapSettings } from '../../providers/MapSettingsProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';

const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export function SettingsScreen({ showBack = false }) {
  const router = useRouter();
  const { mode, setMode, theme } = useTheme();
  const { user, isConfigured, signOut } = useAuth();
  const { rotationEnabled, setRotationEnabled } = useMapSettings();
  const { simulateStepsEnabled, setSimulateStepsEnabled } = useHealthSettings();
  const { colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const name =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Walker';

  return (
    <Screen scrollable contentContainerStyle={styles.screen}>
      <AppHeader onBack={showBack ? () => router.back() : undefined} />

      <View style={styles.section}>
        <SectionHeading
          title="Appearance"
          description="Choose how Walk Across America looks."
        />
        <View style={styles.modeRow}>
          {APPEARANCE_OPTIONS.map((option) => {
            const isActive = mode === option.value;

            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={`${option.label} mode`}
                accessibilityState={{ selected: isActive }}
                onPress={() => setMode(option.value)}
                style={({ pressed }) => [
                  styles.modeOption,
                  isActive ? styles.modeActive : styles.modeInactive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={option.icon}
                  size={18}
                  color={isActive ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    styles.modeLabel,
                    { color: isActive ? colors.text : colors.textMuted },
                  ]}
                >
                  {option.label}
                </Text>
                {isActive ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={colors.primary}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Health Connect" />
        <HealthConnectCard />
        <Card style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingText}>
              <Text style={textStyles.body}>Simulate steps</Text>
              <Text style={textStyles.bodyMuted}>
                When Health Connect is not available, use a random step count
                between 1 and 20,000 for each day.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Simulate steps when Health Connect is unavailable"
              value={simulateStepsEnabled}
              onValueChange={setSimulateStepsEnabled}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.textInverse}
              ios_backgroundColor={colors.surfaceInset}
            />
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Map" />
        <Card style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingText}>
              <Text style={textStyles.body}>Map rotation</Text>
              <Text style={textStyles.bodyMuted}>
                Allow turning the map with two fingers or right-drag.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Map rotation"
              value={rotationEnabled}
              onValueChange={setRotationEnabled}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.textInverse}
              ios_backgroundColor={colors.surfaceInset}
            />
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Account" />
        <Card style={styles.settingCard}>
          {user ? (
            <>
              <View style={styles.accountRow}>
                <View style={styles.iconBadge}>
                  <Ionicons name="person-outline" size={18} color={colors.primary} />
                </View>
                <View style={styles.settingText}>
                  <Text style={textStyles.body} numberOfLines={1}>
                    {name}
                  </Text>
                  {user.email ? (
                    <Text style={textStyles.caption} numberOfLines={1}>
                      {user.email}
                    </Text>
                  ) : null}
                </View>
                <Badge label="Signed in" tone="success" dot />
              </View>
              <Button
                variant="secondary"
                label="Sign out"
                icon="log-out-outline"
                onPress={() => signOut()}
                style={styles.alignStart}
              />
            </>
          ) : (
            <>
              <Text style={textStyles.bodyMuted}>
                {isConfigured
                  ? 'Sign in to sync saved routes with your account.'
                  : 'Sign-in is unavailable until Supabase is configured.'}
              </Text>
              {isConfigured ? (
                <Button
                  variant="secondary"
                  label="Go to sign in"
                  icon="person-outline"
                  onPress={() => router.navigate('/sign-in')}
                  style={styles.alignStart}
                />
              ) : null}
            </>
          )}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Privacy" />
        <Card style={styles.settingCard}>
          <View style={styles.privacyRow}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
            <Text style={[textStyles.bodyMuted, styles.privacyText]}>
              Step data is read on this device from Health Connect. Saved routes and
              sign-in are stored in your Supabase account. Google sign-in is handled
              by Google and Supabase; this app never sees your Google password.
            </Text>
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="About" />
        <Card style={styles.settingCard}>
          <View style={styles.accountRow}>
            <View style={styles.iconBadge}>
              <Ionicons name="walk" size={18} color={colors.primary} />
            </View>
            <View style={styles.settingText}>
              <Text style={textStyles.body}>Walk Across America</Text>
              <Text style={textStyles.caption}>Version {version}</Text>
            </View>
          </View>
          <Text style={textStyles.caption}>
            Daily steps come from Health Connect on Android. Distance is estimated
            from your step count.
          </Text>
        </Card>
      </View>
    </Screen>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    screen: {
      paddingBottom: spacing.xxl,
    },
    section: {
      marginTop: spacing.xl,
      gap: spacing.md,
    },
    modeRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    modeOption: {
      flex: 1,
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: 12,
      borderWidth: 1,
    },
    modeActive: {
      backgroundColor: colors.surface,
      borderColor: colors.primary,
    },
    modeInactive: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
    modeLabel: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
    },
    pressed: {
      opacity: 0.8,
    },
    settingCard: {
      gap: spacing.md,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    settingText: {
      flex: 1,
      gap: 2,
    },
    accountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    alignStart: {
      alignSelf: 'flex-start',
    },
    privacyRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    privacyText: {
      flex: 1,
    },
  });
