import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  FloatingInput,
  ProgressSteps,
  Skeleton,
} from '../../components';
import { Brand } from '../../components/Brand';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { ProfileAvatar as DrawerProfileAvatar } from '../../components/ui/drawer';
import { AuthMessage } from '../auth/AuthLayout';
import { useAuthComponentColors } from '../auth/useAuthComponentColors';
import { validateFullName } from '../auth/validation';
import { uploadAvatar } from '../profile/avatarUpload';
import {
  AVATAR_PRESETS,
  avatarPresetValue,
  getAvatarPreset,
  isAvatarUrl,
} from '../profile/avatars';
import { ProfileAvatar } from '../profile/ProfileAvatar';

const STEPS = [
  { label: 'Welcome', title: 'Welcome' },
  { label: 'Profile', title: 'Choose a name' },
  { label: 'Avatar', title: 'Choose your avatar' },
  { label: 'Finish', title: 'You are all set' },
];

const STEP_INDICATORS = STEPS.map(({ label }) => ({ label }));

// Keep the last avatar row the same tile size as a full row.
const AVATAR_COLUMNS = 4;
const AVATAR_FILLERS =
  (AVATAR_COLUMNS - ((AVATAR_PRESETS.length + 1) % AVATAR_COLUMNS)) %
  AVATAR_COLUMNS;

function clampStep(value) {
  return Math.min(Math.max(Number(value) || 1, 1), STEPS.length);
}

function StepActions({
  onBack,
  onContinue,
  continueLabel = 'Continue',
  loading = false,
  backLoading = false,
  disabled = false,
}) {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.actionRow}>
      <View style={styles.actionButton}>
        <Button
          variant="secondary"
          label="Back"
          icon="arrow-back"
          onPress={onBack}
          loading={backLoading}
          spinnerColor={theme.colors.onPrimary}
          disabled={loading || disabled}
          fullWidth
        />
      </View>
      <View style={styles.actionButton}>
        <Button
          label={continueLabel}
          onPress={onContinue}
          loading={loading && !backLoading}
          disabled={disabled || backLoading}
          fullWidth
        />
      </View>
    </View>
  );
}

export function OnboardingScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const componentColors = useAuthComponentColors();
  const {
    user,
    profile,
    profileLoading,
    profileError,
    refreshProfile,
    saveProfile,
  } = useAuth();
  const [step, setStep] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [pendingAvatarAsset, setPendingAvatarAsset] = useState(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [loadedAvatarUrl, setLoadedAvatarUrl] = useState(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pendingBack, setPendingBack] = useState(false);
  const [error, setError] = useState(null);

  const firstName = useMemo(() => {
    const name =
      displayName ||
      profile?.display_name ||
      user?.user_metadata?.full_name ||
      user?.email ||
      'walker';
    return name.split(/[@\s]/)[0];
  }, [displayName, profile?.display_name, user]);

  const finishAvatarLoading =
    step === 4 && isAvatarUrl(avatar) && loadedAvatarUrl !== avatar;
  const avatarPreset = getAvatarPreset(avatar);
  const initialLetter = (displayName || firstName || '')
    .trim()
    .charAt(0)
    .toUpperCase();

  useEffect(() => {
    if (!profile || hydrated) {
      return;
    }

    const persistedStep = profile.onboarding_completed_at
      ? STEPS.length
      : clampStep(profile.onboarding_step);

    setStep(persistedStep);
    setDisplayName(
      profile.display_name ||
        user?.user_metadata?.full_name ||
        user?.email?.split('@')[0] ||
        '',
    );
    setAvatar(profile.avatar_url || null);
    setHydrated(true);
  }, [profile, hydrated, user]);

  const goTo = async (nextStep, updates = {}) => {
    if (saving) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await saveProfile({ onboarding_step: nextStep, ...updates });
      setStep(nextStep);
    } catch (saveError) {
      setError(saveError?.message ?? 'Could not save your progress.');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = async () => {
    if (saving || pendingBack) {
      return;
    }

    setPendingBack(true);

    try {
      await goTo(step - 1);
    } finally {
      setPendingBack(false);
    }
  };

  const handleProfileContinue = async () => {
    const nameError = validateFullName(displayName);

    if (nameError) {
      setError(nameError);
      return;
    }

    await goTo(3, { display_name: displayName.trim() });
  };

  const handleAvatarContinue = async () => {
    if (pendingAvatarAsset) {
      setAvatarUploading(true);
      setError(null);

      try {
        const url = await uploadAvatar(user?.id, pendingAvatarAsset);
        setAvatar(url);
        setPendingAvatarAsset(null);
        await goTo(4, { avatar_url: url });
      } catch (uploadError) {
        setError(uploadError?.message ?? 'Could not upload that avatar.');
      } finally {
        setAvatarUploading(false);
      }

      return;
    }

    await goTo(4, { avatar_url: avatar });
  };

  const handleSkipPhoto = async () => {
    setPendingAvatarAsset(null);
    await goTo(4, { avatar_url: null });
  };

  const handlePickAvatar = async () => {
    if (saving || avatarUploading) {
      return;
    }

    setError(null);

    try {
      if (Platform.OS !== 'web') {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          setError('Photo access is needed to choose an avatar.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });

      if (result.canceled) {
        return;
      }

      const asset = result.assets?.[0];

      if (!asset?.base64) {
        setError('Could not read the selected image.');
        return;
      }

      setPendingAvatarAsset(asset);
    } catch (pickError) {
      setError(pickError?.message ?? 'Could not add that avatar.');
    }
  };

  const handleFinish = async () => {
    if (saving) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await saveProfile({
        onboarding_step: STEPS.length,
        onboarding_completed_at: new Date().toISOString(),
      });
      router.replace('/');
    } catch (finishError) {
      setError(finishError?.message ?? 'Could not finish onboarding.');
    } finally {
      setSaving(false);
    }
  };

  if (profileLoading || !profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          {profileError ? (
            <>
              <AuthMessage>
                {profileError.message ??
                  'Your profile could not be loaded.'}
              </AuthMessage>
              <Button label="Try again" onPress={refreshProfile} />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.primary} />
              <Text style={{ color: colors.textMuted }}>
                Loading your profile…
              </Text>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (step === null) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.shell}>
          <View style={styles.topBar}>
            <View style={styles.backSpacer} />
            <Brand appIcon />
            <View style={styles.backSpacer} />
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <ProgressSteps
              steps={STEP_INDICATORS}
              current={step - 1}
              variant="horizontal"
              pulse
              style={styles.progressSteps}
            />

            {step === 1 ? (
              <View style={styles.step}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>
                  Welcome, {firstName}
                </Text>
                <Text style={[styles.stepBody, { color: colors.textMuted }]}>
                  Lets finish setting up your account. Every step you take can
                  move you across the world, from one coast to the next.
                </Text>
                <View style={styles.bulletList}>
                  {[
                    'Track your daily walking distance.',
                    'Distance follows a virtual walking route.',
                    'Reach landmarks and receive achievements.',
                  ].map(item => (
                    <View key={item} style={styles.bullet}>
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={colors.primary}
                      />
                      <Text
                        style={[styles.bulletText, { color: colors.textMuted }]}
                      >
                        {item}
                      </Text>
                    </View>
                  ))}
                </View>
                <Button
                  label="Let's go"
                  onPress={() => goTo(2)}
                  loading={saving}
                  fullWidth
                />
              </View>
            ) : null}

            {step === 2 ? (
              <View style={styles.step}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>
                  Choose a name
                </Text>
                <Text style={[styles.stepBody, { color: colors.textMuted }]}>
                  Choose the name other walkers will see. You can change it any
                  time.
                </Text>

                <FloatingInput
                  label="Display name"
                  value={displayName}
                  onChangeText={setDisplayName}
                  editable={!saving}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  maxLength={80}
                  colors={componentColors}
                />

                <StepActions
                  onBack={handleBack}
                  backLoading={pendingBack}
                  onContinue={handleProfileContinue}
                  loading={saving}
                />
              </View>
            ) : null}

            {step === 3 ? (
              <View style={styles.step}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>
                  Choose your avatar
                </Text>
                <Text style={[styles.stepBody, { color: colors.textMuted }]}>
                  Pick a look other walkers will see. You can change it any
                  time.
                </Text>

                {pendingAvatarAsset || isAvatarUrl(avatar) ? (
                  <View
                    style={[
                      styles.uploadedAvatar,
                      {
                        backgroundColor: colors.surfaceInset,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Remove selected photo"
                      disabled={saving || avatarUploading}
                      onPress={() => {
                        setAvatar(null);
                        setPendingAvatarAsset(null);
                      }}
                      style={({ pressed }) => [
                        styles.clearAvatar,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name="close"
                        size={16}
                        color={colors.textMuted}
                      />
                    </Pressable>

                    {pendingAvatarAsset ? (
                      <Image
                        source={{ uri: pendingAvatarAsset.uri }}
                        accessibilityLabel="Selected avatar preview"
                        style={styles.uploadedAvatarImage}
                      />
                    ) : (
                      <ProfileAvatar
                        avatar={avatar}
                        name={displayName}
                        size={84}
                      />
                    )}
                    <Text
                      style={[styles.avatarLabel, { color: colors.primary }]}
                    >
                      {pendingAvatarAsset ? 'Selected photo' : 'Your photo'}
                    </Text>
                  </View>
                ) : (
                  <ScrollView
                    style={styles.avatarScroller}
                    contentContainerStyle={styles.avatarGrid}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Use your initial avatar"
                      accessibilityState={{
                        selected: avatar === null,
                        disabled: saving || avatarUploading,
                      }}
                      disabled={saving || avatarUploading}
                      onPress={() => {
                        setAvatar(null);
                        setPendingAvatarAsset(null);
                      }}
                      style={({ pressed }) => [
                        styles.avatarOption,
                        {
                          borderColor:
                            avatar === null ? colors.primary : colors.border,
                          backgroundColor: colors.surface,
                        },
                        (saving || avatarUploading) && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.avatarCircle,
                          { backgroundColor: colors.surfaceInset },
                        ]}
                      >
                        {initialLetter ? (
                          <Text
                            style={[
                              styles.avatarInitial,
                              {
                                color:
                                  avatar === null
                                    ? colors.primary
                                    : colors.textMuted,
                              },
                            ]}
                          >
                            {initialLetter}
                          </Text>
                        ) : (
                          <Ionicons
                            name="person-outline"
                            size={20}
                            color={
                              avatar === null
                                ? colors.primary
                                : colors.textMuted
                            }
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.avatarLabel,
                          {
                            color:
                              avatar === null
                                ? colors.primary
                                : colors.textMuted,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        You
                      </Text>
                    </Pressable>

                    {AVATAR_PRESETS.map(preset => {
                      const value = avatarPresetValue(preset.id);
                      const selected = avatar === value;

                      return (
                        <Pressable
                          key={preset.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Use ${preset.label} avatar`}
                          accessibilityState={{
                            selected,
                            disabled: saving || avatarUploading,
                          }}
                          disabled={saving || avatarUploading}
                          onPress={() => {
                            setAvatar(selected ? null : value);
                            setPendingAvatarAsset(null);
                          }}
                          style={({ pressed }) => [
                            styles.avatarOption,
                            {
                              borderColor: selected
                                ? colors.primary
                                : colors.border,
                              backgroundColor: colors.surface,
                            },
                            (saving || avatarUploading) && styles.disabled,
                            pressed && styles.pressed,
                          ]}
                        >
                          <View
                            style={[
                              styles.avatarCircle,
                              { backgroundColor: colors.surfaceInset },
                            ]}
                          >
                            <Ionicons
                              name={preset.icon}
                              size={20}
                              color={
                                selected ? colors.primary : colors.textMuted
                              }
                            />
                          </View>
                          <Text
                            style={[
                              styles.avatarLabel,
                              {
                                color: selected
                                  ? colors.primary
                                  : colors.textMuted,
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {preset.label}
                          </Text>
                        </Pressable>
                      );
                    })}

                    {Array.from({ length: AVATAR_FILLERS }, (_, index) => (
                      <View
                        key={`avatar-filler-${index}`}
                        style={styles.avatarFiller}
                      />
                    ))}
                  </ScrollView>
                )}

                <Button
                  variant="secondary"
                  label={
                    pendingAvatarAsset || isAvatarUrl(avatar)
                      ? 'Choose a different file'
                      : 'Choose from files'
                  }
                  icon="image-outline"
                  disabled={saving || avatarUploading}
                  onPress={handlePickAvatar}
                  fullWidth
                />

                <StepActions
                  onBack={handleBack}
                  backLoading={pendingBack}
                  onContinue={handleAvatarContinue}
                  loading={saving || avatarUploading}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  label="Skip for now"
                  onPress={handleSkipPhoto}
                  disabled={saving || avatarUploading}
                  fullWidth
                />
              </View>
            ) : null}

            {step === 4 ? (
              <View style={styles.step}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>
                  You're ready, {firstName}
                </Text>
                <Text style={[styles.stepBody, { color: colors.textMuted }]}>
                  Your profile is all set up. The world is yours to explore,
                  one step at a time.
                </Text>

                <Card variant="feature" style={styles.summary}>
                  <View style={styles.summaryAvatar}>
                    {!avatar || failedAvatarUrl === avatar ? (
                      <DrawerProfileAvatar
                        name={displayName || firstName}
                        size={52}
                      />
                    ) : avatarPreset ? (
                      <DrawerProfileAvatar
                        name={displayName || firstName}
                        size={52}
                        glyph={
                          <Ionicons
                            name={avatarPreset.icon}
                            size={23}
                            color={colors.text}
                          />
                        }
                      />
                    ) : (
                      <ProfileAvatar
                        avatar={avatar}
                        name={displayName}
                        size={52}
                        onLoad={() => setLoadedAvatarUrl(avatar)}
                        onError={() => {
                          setLoadedAvatarUrl(avatar);
                          setFailedAvatarUrl(avatar);
                        }}
                        style={{ opacity: finishAvatarLoading ? 0 : 1 }}
                      />
                    )}
                    {finishAvatarLoading ? (
                      <Skeleton
                        width={52}
                        height={52}
                        radius="full"
                        style={styles.summaryAvatarSkeleton}
                      />
                    ) : null}
                  </View>
                  <View style={styles.summaryText}>
                    {finishAvatarLoading ? (
                      <Skeleton width="70%" height={18} radius="sm" />
                    ) : (
                      <Text
                        style={[styles.summaryName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {displayName || firstName}
                      </Text>
                    )}
                  </View>
                </Card>

                <StepActions
                  onBack={handleBack}
                  backLoading={pendingBack}
                  onContinue={handleFinish}
                  continueLabel="Finish"
                  loading={saving}
                />
              </View>
            ) : null}

            <AuthMessage>{error}</AuthMessage>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flexGrow: 1,
      padding: spacing.lg,
      justifyContent: 'center',
    },
    shell: {
      width: '100%',
      maxWidth: 620,
      alignSelf: 'center',
      gap: spacing.lg,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    backSpacer: {
      width: 38,
      height: 38,
    },
    card: {
      borderWidth: 1,
      borderRadius: 20,
      padding: spacing.lg,
      gap: spacing.md,
    },
    step: {
      gap: spacing.md,
    },
    actionRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    actionButton: {
      flex: 1,
    },
    progressSteps: {
      marginBottom: spacing.md,
    },
    stepTitle: {
      fontSize: fontSizes.xxl,
      lineHeight: 36,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
    },
    stepBody: {
      marginTop: -spacing.sm,
      fontSize: fontSizes.md,
      lineHeight: 22,
    },
    bulletList: {
      gap: spacing.sm,
      marginVertical: spacing.xs,
    },
    bullet: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    bulletText: {
      flex: 1,
      fontSize: fontSizes.sm,
      lineHeight: 20,
    },
    optionLabel: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
    },
    avatarScroller: {
      height: 220,
      borderWidth: 1,
      borderRadius: 14,
      backgroundColor: colors.surfaceInset,
      borderColor: colors.border,
    },
    avatarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      padding: spacing.sm,
    },
    avatarOption: {
      flexBasis: '22%',
      flexGrow: 1,
      minWidth: 0,
      alignItems: 'center',
      gap: spacing.xs,
      borderWidth: 1,
      borderRadius: 14,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
    },
    avatarFiller: {
      flexBasis: '22%',
      flexGrow: 1,
      minWidth: 0,
    },
    avatarLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.medium,
    },
    avatarCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      fontSize: 16,
      lineHeight: 20,
      fontWeight: '700',
    },
    uploadedAvatar: {
      alignSelf: 'center',
      alignItems: 'center',
      gap: spacing.sm,
      minWidth: 200,
      borderWidth: 1,
      borderRadius: 20,
      paddingVertical: spacing.lg,
      paddingHorizontal: spacing.xl,
    },
    uploadedAvatarImage: {
      width: 84,
      height: 84,
      borderRadius: 42,
    },
    clearAvatar: {
      position: 'absolute',
      top: spacing.sm,
      right: spacing.sm,
      zIndex: 1,
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    summary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    summaryAvatar: {
      width: 52,
      height: 52,
    },
    summaryAvatarSkeleton: {
      position: 'absolute',
      top: 0,
      left: 0,
    },
    summaryText: {
      flex: 1,
      gap: 2,
    },
    summaryName: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.semibold,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      padding: spacing.lg,
    },
    pressed: {
      opacity: 0.8,
    },
    disabled: {
      opacity: 0.5,
    },
  });
