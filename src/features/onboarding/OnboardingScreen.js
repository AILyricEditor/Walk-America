import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingInput } from '@/components/ui/floating-input';

import {
  Button,
  Card,
  ProgressSteps,
  Skeleton,
} from '../../components';
import { Brand } from '../../components/Brand';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { ProfileAvatar as DrawerProfileAvatar } from '../../components/ui/drawer';
import { AuthMessage } from '../auth/AuthLayout';
import { validateFullName } from '../auth/validation';
import { AvatarPresetIcon } from '../profile/AvatarPresetIcon';
import { uploadAvatar } from '../profile/avatarUpload';
import {
  AVATAR_PRESETS,
  avatarPresetValue,
  getAvatarPreset,
  isAvatarUrl,
} from '../profile/avatars';
import { ProfileAvatar } from '../profile/ProfileAvatar';
import { HealthConnectOnboardingStep } from './HealthConnectOnboardingStep';

const STEPS = [
  { label: 'Welcome', title: 'Welcome' },
  { label: 'Profile', title: 'Set up your profile' },
  { label: 'Health', title: 'Connect Health Connect' },
  { label: 'Finish', title: 'You are all set' },
];

const STEP_INDICATORS = STEPS.map(({ label }) => ({ label }));

// Keep the last avatar row the same tile size as a full row.
const AVATAR_COLUMNS = 4;

function clampStep(value) {
  return Math.min(Math.max(Number(value) || 1, 1), STEPS.length);
}

function StepActions({
  onBack,
  onContinue,
  continueLabel = 'Continue',
  continueVariant = 'primary',
  loading = false,
  backLoading = false,
  disabled = false,
}) {
  const { theme } = useTheme();
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.actionRow}>
      <View style={[styles.actionButton, styles.actionButtonBack]}>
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
      <View style={[styles.actionButton, styles.actionButtonContinue]}>
        <Button
          variant={continueVariant}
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

function OnboardingSkeleton() {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.scroll}>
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
            <View style={styles.skeletonSteps}>
              {[0, 1, 2, 3].map(item => (
                <View key={item} style={styles.skeletonStep}>
                  <Skeleton width={28} height={28} radius="full" />
                  <Skeleton width={44} height={10} radius="sm" />
                </View>
              ))}
            </View>

            <View style={styles.skeletonBlock}>
              <Skeleton width="65%" height={28} radius="sm" />
              <Skeleton width="100%" height={14} radius="sm" />
              <Skeleton width="82%" height={14} radius="sm" />
            </View>

            <Skeleton width="100%" height={52} radius="md" />
            <Skeleton width="100%" height={48} radius="md" />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

// Capitalizes the first letter of a string, used when defaulting a name
// from an email address (e.g. "john@example.com" → "John").
function capitalizeFirst(value = '') {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function OnboardingScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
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
  const [savedPhotoUrl, setSavedPhotoUrl] = useState(null);
  const [pendingAvatarAsset, setPendingAvatarAsset] = useState(null);
  const [pendingSelected, setPendingSelected] = useState(false);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(true);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [loadedAvatarUrl, setLoadedAvatarUrl] = useState(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pendingBack, setPendingBack] = useState(false);
  const [error, setError] = useState(null);
  const [nameError, setNameError] = useState(null);

  useEffect(() => {
    if (step !== 4) {
      // Re-show the skeleton the next time the finish preview is opened.
      setLoadedAvatarUrl(null);
    }
  }, [step]);

  const firstName = useMemo(() => {
    const name =
      displayName ||
      profile?.display_name ||
      user?.user_metadata?.full_name ||
      user?.email ||
      'walker';
    const base = name.split(/[@\s]/)[0];
    return capitalizeFirst(base);
  }, [displayName, profile?.display_name, user]);

  const finishAvatarLoading =
    step === 4 && isAvatarUrl(avatar) && loadedAvatarUrl !== avatar;
  const avatarPreset = getAvatarPreset(avatar);
  const photoSelected =
    (pendingSelected && Boolean(pendingAvatarAsset)) ||
    (!pendingSelected && isAvatarUrl(avatar));
  const initialSelected = !pendingSelected && !avatar;
  const photoPanelOpen = photoSelected && photoPreviewOpen;
  const hasAvatarChoice = Boolean(pendingAvatarAsset) || Boolean(avatar);
  const photoOptionCount =
    (pendingAvatarAsset ? 1 : 0) + (savedPhotoUrl ? 1 : 0);
  const avatarFillers =
    (AVATAR_COLUMNS -
      ((AVATAR_PRESETS.length + 1 + photoOptionCount) % AVATAR_COLUMNS)) %
    AVATAR_COLUMNS;

  const handleAvatarLoaded = () => {
    const loadedUrl = avatar;

    // Let the image paint a couple of frames before removing the skeleton.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setLoadedAvatarUrl(loadedUrl));
    });
  };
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
        capitalizeFirst(user?.email?.split('@')[0]) ||
        '',
    );
    setAvatar(profile.avatar_url || null);
    setSavedPhotoUrl(
      isAvatarUrl(profile.avatar_url) ? profile.avatar_url : null,
    );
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
    const validationError = validateFullName(displayName);

    if (validationError) {
      setNameError(validationError);
      return;
    }

    setNameError(null);
    setError(null);

    // Upload a newly picked photo first, then save profile+avatar together.
    if (pendingSelected && pendingAvatarAsset) {
      setAvatarUploading(true);

      try {
        const url = await uploadAvatar(user?.id, pendingAvatarAsset);
        setAvatar(url);
        setSavedPhotoUrl(url);
        setPendingAvatarAsset(null);
        setPendingSelected(false);
        await goTo(3, { display_name: displayName.trim(), avatar_url: url });
      } catch (uploadError) {
        setError(uploadError?.message ?? 'Could not upload that avatar.');
      } finally {
        setAvatarUploading(false);
      }

      return;
    }

    await goTo(3, { display_name: displayName.trim(), avatar_url: avatar });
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
      setPendingSelected(true);
      setPhotoPreviewOpen(true);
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
    if (!profileError) {
      return <OnboardingSkeleton />;
    }

    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <AuthMessage>
            {profileError.message ?? 'Your profile could not be loaded.'}
          </AuthMessage>
          <Button label="Try again" onPress={refreshProfile} />
        </View>
      </SafeAreaView>
    );
  }

  if (step === null) {
    return <OnboardingSkeleton />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior="padding" style={styles.safe}>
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
                  Set up your profile
                </Text>
                <Text style={[styles.stepBody, { color: colors.textMuted }]}>
                  You can change it at anytime.
                </Text>

                <View style={styles.profileHeaderRow}>
                  <View style={styles.profileAvatarColumn}>
                    {photoPanelOpen ? (
                      <View
                        style={[
                          styles.profileAvatarPreview,
                          styles.uploadedAvatarSmall,
                          {
                            backgroundColor: colors.surfaceInset,
                            borderColor: colors.primary,
                          },
                        ]}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Close photo preview"
                          disabled={saving || avatarUploading}
                          hitSlop={8}
                          onPress={() => setPhotoPreviewOpen(false)}
                          style={({ pressed }) => [
                            styles.clearAvatar,
                            styles.clearAvatarSmall,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                            },
                            pressed && styles.pressed,
                          ]}
                        >
                          <Ionicons
                            name="close"
                            size={14}
                            color={colors.textMuted}
                          />
                        </Pressable>

                        {pendingSelected && pendingAvatarAsset ? (
                          <Image
                            source={{ uri: pendingAvatarAsset.uri }}
                            accessibilityLabel="Selected avatar preview"
                            style={styles.uploadedAvatarImageSmall}
                          />
                        ) : (
                          <ProfileAvatar
                            avatar={avatar}
                            name={displayName}
                            size={56}
                          />
                        )}
                      </View>
                    ) : (
                      <View style={styles.profileAvatarPreview}>
                        <ProfileAvatar
                          avatar={avatar}
                          name={displayName || firstName}
                          size={56}
                        />
                      </View>
                    )}
                  </View>

                  <View style={styles.profileNameColumn}>
                    <FloatingInput
                      label="Display name"
                      value={displayName}
                      onChangeText={value => {
                        setDisplayName(value);
                        setNameError(null);
                      }}
                      error={nameError ?? undefined}
                      editable={!saving}
                      autoCapitalize="words"
                      autoComplete="name"
                      textContentType="name"
                      right={
                        <Text
                          style={{
                            fontSize: 12,
                            color:
                              displayName.length > 24
                                ? colors.error
                                : colors.textMuted,
                          }}
                        >
                          {displayName.length}/24
                        </Text>
                      }
                    />
                  </View>
                </View>

                <Button
                  variant="secondary"
                  size="sm"
                  label={
                    pendingAvatarAsset || isAvatarUrl(avatar)
                      ? 'Change photo'
                      : 'Upload photo'
                  }
                  icon="image-outline"
                  disabled={saving || avatarUploading}
                  onPress={handlePickAvatar}
                />

                <View style={styles.avatarSection}>
                  <Text style={[styles.optionLabel, { color: colors.textMuted }]}>
                    Choose an avatar
                  </Text>

                  <ScrollView
                    style={[
                      styles.avatarScroller,
                      photoPanelOpen && styles.hidden,
                    ]}
                    contentContainerStyle={styles.avatarGrid}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                  >
                    {pendingAvatarAsset ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Use your new photo"
                        accessibilityState={{
                          selected: pendingSelected,
                          disabled: saving || avatarUploading,
                        }}
                        disabled={saving || avatarUploading}
                        onPress={() => {
                          setPendingSelected(true);
                          setPhotoPreviewOpen(true);
                        }}
                        style={({ pressed }) => [
                          styles.avatarOption,
                          {
                            borderColor: pendingSelected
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
                            styles.avatarPhotoCircle,
                            { backgroundColor: colors.surfaceInset },
                          ]}
                        >
                          <Image
                            source={{ uri: pendingAvatarAsset.uri }}
                            style={styles.avatarPhoto}
                          />
                        </View>
                        <Text
                          style={[
                            styles.avatarLabel,
                            {
                              color: pendingSelected
                                ? colors.primary
                                : colors.textMuted,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          Upload
                        </Text>
                      </Pressable>
                    ) : null}

                    {savedPhotoUrl ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Use your uploaded photo"
                        accessibilityState={{
                          selected:
                            !pendingSelected && avatar === savedPhotoUrl,
                          disabled: saving || avatarUploading,
                        }}
                        disabled={saving || avatarUploading}
                        onPress={() => {
                          setAvatar(savedPhotoUrl);
                          setPendingSelected(false);
                          setPhotoPreviewOpen(true);
                        }}
                        style={({ pressed }) => [
                          styles.avatarOption,
                          {
                            borderColor:
                              !pendingSelected && avatar === savedPhotoUrl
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
                            styles.avatarPhotoCircle,
                            { backgroundColor: colors.surfaceInset },
                          ]}
                        >
                          <Image
                            source={{ uri: savedPhotoUrl }}
                            style={styles.avatarPhoto}
                          />
                        </View>
                        <Text
                          style={[
                            styles.avatarLabel,
                            {
                              color:
                                !pendingSelected && avatar === savedPhotoUrl
                                  ? colors.primary
                                  : colors.textMuted,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          Upload
                        </Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Use your initial avatar"
                      accessibilityState={{
                        selected: initialSelected,
                        disabled: saving || avatarUploading,
                      }}
                      disabled={saving || avatarUploading}
                      onPress={() => {
                        setAvatar(null);
                        setPendingSelected(false);
                      }}
                      style={({ pressed }) => [
                        styles.avatarOption,
                        {
                          borderColor:
                            initialSelected ? colors.primary : colors.border,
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
                                  initialSelected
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
                              initialSelected ? colors.primary : colors.textMuted
                            }
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.avatarLabel,
                          {
                            color:
                              initialSelected ? colors.primary : colors.textMuted,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        You
                      </Text>
                    </Pressable>

                    {AVATAR_PRESETS.map(preset => {
                      const value = avatarPresetValue(preset.id);
                      const selected = !pendingSelected && avatar === value;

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
                            setAvatar(value);
                            setPendingSelected(false);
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
                            <AvatarPresetIcon
                              preset={preset}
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

                    {Array.from({ length: avatarFillers }, (_, index) => (
                      <View
                        key={`avatar-filler-${index}`}
                        style={styles.avatarFiller}
                      />
                    ))}
                  </ScrollView>
                </View>

                <StepActions
                  onBack={handleBack}
                  backLoading={pendingBack}
                  onContinue={handleProfileContinue}
                  loading={saving || avatarUploading}
                />
              </View>
            ) : null}

            {step === 3 ? (
              <View style={styles.step}>
                <HealthConnectOnboardingStep />
                <StepActions
                  onBack={handleBack}
                  backLoading={pendingBack}
                  onContinue={() => goTo(4)}
                  continueLabel="Continue"
                  loading={saving}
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
                          <AvatarPresetIcon
                            preset={avatarPreset}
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
                        onLoad={handleAvatarLoaded}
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
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flexGrow: 1,
      paddingHorizontal: responsive.gutter,
      paddingVertical: responsive.isLandscape ? spacing.md : spacing.lg,
      justifyContent: 'center',
    },
    shell: {
      width: '100%',
      maxWidth: Math.min(620, responsive.contentWidth),
      alignSelf: 'center',
      gap: responsive.sectionGap,
    },
    skeletonSteps: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    skeletonStep: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.xs,
    },
    skeletonBlock: {
      gap: spacing.sm,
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
      flexShrink: 1,
    },
    card: {
      borderWidth: 1,
      borderRadius: 20,
      padding: responsive.isCompact ? spacing.md : spacing.lg,
      gap: responsive.cardGap,
    },
    step: {
      gap: responsive.cardGap,
    },
    actionRow: {
      width: '100%',
      flexDirection: 'row',
      flexWrap: 'nowrap',
      alignItems: 'stretch',
      gap: spacing.sm,
    },
    actionButton: {
      minWidth: 0,
    },
    actionButtonBack: {
      flexGrow: 35,
      flexShrink: 1,
      flexBasis: 0,
    },
    actionButtonContinue: {
      flexGrow: 65,
      flexShrink: 1,
      flexBasis: 0,
    },
    profileHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    profileAvatarColumn: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileAvatarPreview: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    uploadedAvatarSmall: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    profileNameColumn: {
      flex: 1,
      minWidth: 0,
    },
    avatarSection: {
      gap: spacing.sm,
    },
    progressSteps: {
      marginBottom: spacing.md,
    },
    stepTitle: {
      fontSize: responsive.font(fontSizes.xxl),
      lineHeight: responsive.font(36),
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
    },
    stepBody: {
      marginTop: -spacing.sm,
      fontSize: responsive.font(fontSizes.md),
      lineHeight: responsive.font(22),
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
      height: responsive.isTabletUp ? 240 : responsive.isCompact ? 170 : 190,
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
      flexBasis: responsive.isTabletUp ? '13%' : '22%',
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
      flexBasis: responsive.isTabletUp ? '13%' : '22%',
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
    avatarPhotoCircle: {
      overflow: 'hidden',
    },
    avatarPhoto: {
      width: '100%',
      height: '100%',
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
      minWidth: 0,
      maxWidth: '100%',
      borderWidth: 1,
      borderRadius: 20,
      paddingVertical: spacing.lg,
      paddingHorizontal: responsive.isCompact ? spacing.md : spacing.xl,
    },
    uploadedAvatarImage: {
      width: 84,
      height: 84,
      borderRadius: 42,
    },
    uploadedAvatarImageSmall: {
      width: 56,
      height: 56,
      borderRadius: 28,
    },
    clearAvatar: {
      position: 'absolute',
      top: spacing.sm,
      right: spacing.sm,
      zIndex: 1,
      width: Math.max(32, responsive.touchTarget - 16),
      height: Math.max(32, responsive.touchTarget - 16),
      borderRadius: Math.max(16, responsive.touchTarget / 2 - 8),
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    clearAvatarSmall: {
      top: -6,
      right: -6,
      width: 24,
      height: 24,
      borderRadius: 12,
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
      zIndex: 1,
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
    hidden: {
      display: 'none',
    },
  });



