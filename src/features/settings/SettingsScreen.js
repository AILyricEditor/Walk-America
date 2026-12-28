import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Switch } from '@/components/ui/switch';
import { KitProvider } from '@/lib/kit';

import {
  AppHeader,
  Button,
  Card,
  Screen,
  SectionHeading,
} from '../../components';
import { useSectionBack } from '../../hooks/useSectionBack';
import { HealthConnectCard } from '../health/HealthConnectCard';
import { SimulatedStepsControls } from '../health/SimulatedStepsControls';
import {
  DEFAULT_STRIDE_LENGTH_METERS,
  MAX_STRIDE_LENGTH_METERS,
  MIN_STRIDE_LENGTH_METERS,
  normalizeStrideLengthMeters,
} from '../health/walkingStats';
import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import { useMapSettings } from '../../providers/MapSettingsProvider';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';

const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

function SettingRow({ title, description, control, children }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.settingBlock}>
      <View style={styles.settingRow}>
        <View style={styles.settingText}>
          <Text style={textStyles.body}>{title}</Text>
          {description ? (
            <Text style={textStyles.bodyMuted}>{description}</Text>
          ) : null}
        </View>
        {control}
      </View>
      {children}
    </View>
  );
}

export function SettingsScreen({ showBack = false, showMenu = true }) {
  const goBack = useSectionBack();
  const { profile, saveProfile } = useAuth();
  const { mode, setMode, theme } = useTheme();
  const { rotationEnabled, setRotationEnabled } = useMapSettings();
  const { simulateStepsEnabled, setSimulateStepsEnabled } = useHealthSettings();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const savedStride = normalizeStrideLengthMeters(profile?.stride_length_meters);
  const [strideInput, setStrideInput] = useState(String(savedStride.toFixed(2)));
  const [strideSaving, setStrideSaving] = useState(false);
  const [strideError, setStrideError] = useState(null);
  const [strideSaved, setStrideSaved] = useState(false);

  useEffect(() => {
    setStrideInput(String(normalizeStrideLengthMeters(profile?.stride_length_meters).toFixed(2)));
  }, [profile?.stride_length_meters]);

  const handleSaveStride = async () => {
    const value = Number(strideInput);
    if (!Number.isFinite(value) || value < MIN_STRIDE_LENGTH_METERS || value > MAX_STRIDE_LENGTH_METERS) {
      setStrideError(`Enter a value between ${MIN_STRIDE_LENGTH_METERS.toFixed(2)} and ${MAX_STRIDE_LENGTH_METERS.toFixed(2)} meters.`);
      setStrideSaved(false);
      return;
    }

    const normalized = Math.round(value * 100) / 100;
    setStrideSaving(true);
    setStrideError(null);
    setStrideSaved(false);

    try {
      await saveProfile({ stride_length_meters: normalized });
      setStrideInput(normalized.toFixed(2));
      setStrideSaved(true);
    } catch (saveError) {
      setStrideError(saveError?.message ?? 'Could not save stride length.');
    } finally {
      setStrideSaving(false);
    }
  };

  return (
    <Screen
      scrollable
      contentContainerStyle={styles.screen}
      header={
        <AppHeader
          onBack={showBack ? goBack : undefined}
          showMenu={showMenu}
        />
      }
    >
      <View style={styles.section}>
        <SectionHeading title="Appearance" />
        <Card style={styles.settingCard}>
          <SettingRow
            title="Theme"
            control={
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
                        size={16}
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
                    </Pressable>
                  );
                })}
              </View>
            }
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Health Connect" />
        <HealthConnectCard />
        <Card style={styles.settingCard}>
          <SettingRow
            title="Simulate steps"
            description="Use sample step data instead of Health Connect."
            control={
              <KitProvider scheme={mode}>
                <Switch
                  accessibilityLabel="Simulate steps instead of Health Connect"
                  value={simulateStepsEnabled}
                  onValueChange={setSimulateStepsEnabled}
                  variant="material"
                  accent={colors.primary}
                />
              </KitProvider>
            }
          >
            {simulateStepsEnabled ? <SimulatedStepsControls /> : null}
          </SettingRow>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Walking distance" />
        <Card style={styles.settingCard}>
          <View style={styles.settingBlock}>
            <View style={styles.settingText}>
              <Text style={textStyles.body}>Stride length</Text>
              <Text style={textStyles.bodyMuted}>
                Distance is estimated from your step count using your stride length.
                The default is {DEFAULT_STRIDE_LENGTH_METERS.toFixed(2)} m.
              </Text>
            </View>

            <View style={styles.strideRow}>
              <TextInput
                value={strideInput}
                onChangeText={(value) => {
                  setStrideInput(value);
                  setStrideError(null);
                  setStrideSaved(false);
                }}
                keyboardType="decimal-pad"
                inputMode="decimal"
                accessibilityLabel="Stride length in meters"
                style={[
                  styles.strideInput,
                  {
                    color: colors.text,
                    borderColor: strideError ? colors.error : colors.border,
                    backgroundColor: colors.surfaceInset,
                  },
                ]}
                placeholder={DEFAULT_STRIDE_LENGTH_METERS.toFixed(2)}
                placeholderTextColor={colors.textMuted}
              />
              <Text style={[textStyles.body, { color: colors.textMuted }]}>m</Text>
              <View style={styles.strideSaveButton}>
                <Button
                  variant="secondary"
                  size="sm"
                  label={strideSaving ? 'Saving...' : 'Save'}
                  onPress={handleSaveStride}
                  loading={strideSaving}
                />
              </View>
            </View>

            {strideError ? (
              <Text style={[textStyles.caption, { color: colors.error }]}>{strideError}</Text>
            ) : null}
            {strideSaved ? (
              <Text style={[textStyles.caption, { color: colors.success }]}>
                Stride length saved. Distance estimates will use this value.
              </Text>
            ) : null}
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="Map" />
        <Card style={styles.settingCard}>
          <SettingRow
            title="Map rotation"
            description="Allow two-finger rotation."
            control={
              <KitProvider scheme={mode}>
                <Switch
                  accessibilityLabel="Map rotation"
                  value={rotationEnabled}
                  onValueChange={setRotationEnabled}
                  variant="material"
                  accent={colors.primary}
                />
              </KitProvider>
            }
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeading title="About & privacy" />
        <Card style={styles.settingCard}>
          <SettingRow
            title="Walk Across America"
            description={`Version ${version}`}
            control={
              <View style={styles.iconBadge}>
                <Ionicons name="walk" size={18} color={colors.primary} />
              </View>
            }
          />
          <Text style={textStyles.bodyMuted}>
            Steps stay on-device via Health Connect, while saved routes and sign-in
            data are stored in your Supabase account.
          </Text>
        </Card>
      </View>
    </Screen>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    screen: {
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
      paddingBottom: spacing.xxl,
    },
    section: {
      marginTop: responsive.sectionGap,
      gap: spacing.md,
    },
    settingCard: {
      gap: spacing.md,
    },
    settingBlock: {
      gap: spacing.md,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    settingText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    modeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flexShrink: 0,
    },
    modeOption: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
    },
    modeActive: {
      backgroundColor: colors.surfaceInset,
      borderColor: colors.primary,
    },
    modeInactive: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
    modeLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
    },
    pressed: {
      opacity: 0.8,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
    },
    strideRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    strideInput: {
      width: 96,
      minHeight: 44,
      borderWidth: 1,
      borderRadius: radii.md,
      paddingHorizontal: spacing.sm,
      fontSize: fontSizes.md,
    },
    strideSaveButton: {
      marginLeft: 'auto',
    },
  });
