import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FloatingInput } from '@/components/ui/floating-input';

import {
  AppDialog,
  AppHeader,
  Button,
  Card,
  FloatingInput as MultilineInput,
  LoadingState,
  Screen,
  ScrollEdgeShadow,
  useScrollEdges,
} from '../../components';
import { StatefulButton } from '../../components/ui/stateful-button';
import { useSectionBack } from '../../hooks/useSectionBack';
import { useAuthComponentColors } from '../auth/useAuthComponentColors';
import { validateFullName } from '../auth/validation';
import { uploadAvatar } from './avatarUpload';
import { AvatarPresetIcon } from './AvatarPresetIcon';
import { AVATAR_PRESETS, avatarPresetValue, isAvatarUrl } from './avatars';
import { ProfileAvatar } from './ProfileAvatar';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';

const PREVIEW_SIZE = 96;

/**
 * Edits the persisted profile row (display name, bio, avatar) using the same
 * AuthProvider.saveProfile and avatar upload helpers as onboarding.
 */
export function ProfileEditScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const componentColors = useAuthComponentColors();
  const {
    user,
    profile,
    isLoading,
    isConfigured,
    saveProfile,
  } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [savedPhotoUrl, setSavedPhotoUrl] = useState(null);
  const [pendingAvatarAsset, setPendingAvatarAsset] = useState(null);
  const [pendingSelected, setPendingSelected] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [nameError, setNameError] = useState(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const presetEdges = useScrollEdges();
  const headerRef = useRef(null);
  const discardConfirmedRef = useRef(false);
  const initialRef = useRef(null);

  const goBack = useSectionBack();

  useEffect(() => {
    if (!profile || hydrated) {
      return;
    }

    const initialDisplayName =
      profile.display_name ||
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.email?.split('@')[0] ||
      '';
    const initialBio = profile.bio ?? '';
    const storedAvatar = profile.avatar_url ?? null;

    setDisplayName(initialDisplayName);
    setBio(initialBio);
    setAvatar(storedAvatar);
    setSavedPhotoUrl(isAvatarUrl(storedAvatar) ? storedAvatar : null);
    initialRef.current = {
      displayName: initialDisplayName,
      bio: initialBio,
      avatar: storedAvatar,
    };
    setHydrated(true);
  }, [hydrated, profile, user]);

  const initial = initialRef.current;
  const isDirty =
    hydrated &&
    Boolean(initial) &&
    (displayName !== initial.displayName ||
      bio !== initial.bio ||
      avatar !== initial.avatar ||
      (pendingSelected && Boolean(pendingAvatarAsset)));

  // Same leave guard as the achievement creation page: the header back button
  // and the Cancel button ask before throwing away unsaved changes.
  const requestBack = () => {
    if (saving) {
      return;
    }
    if (isDirty) {
      setConfirmLeave(true);
      return;
    }
    goBack();
  };

  const beforeBack = () => {
    if (discardConfirmedRef.current) {
      return;
    }
    if (saving) {
      return false;
    }
    if (isDirty) {
      setConfirmLeave(true);
      return false;
    }
  };

  const handlePickPhoto = async () => {
    if (saving) {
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
    } catch (pickError) {
      setError(pickError?.message ?? 'Could not add that avatar.');
    }
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }

    const validationError = validateFullName(displayName);

    if (validationError) {
      setNameError(validationError);
      return new Error(validationError);
    }

    setNameError(null);

    if (!user) {
      setError('Sign in to update your profile.');
      return new Error('Sign in to update your profile.');
    }

    setSaving(true);
    setError(null);

    try {
      let nextAvatar = avatar;

      if (pendingSelected && pendingAvatarAsset) {
        nextAvatar = await uploadAvatar(user.id, pendingAvatarAsset);
      }

      await saveProfile({
        display_name: displayName.trim(),
        bio: bio.trim() ? bio.trim() : null,
        avatar_url: nextAvatar,
      });
      goBack();
    } catch (saveError) {
      setError(saveError?.message ?? 'Could not save your profile.');
      return saveError;
    } finally {
      setSaving(false);
    }
  };

  if (!isConfigured) {
    return (
      <Screen
        scrollable
        contentContainerStyle={styles.screen}
        header={<AppHeader onBack={goBack} showAvatar={false} />}
      >
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Supabase is not configured</Text>
          <Text style={textStyles.bodyMuted}>
            Profile editing needs the public Supabase URL and publishable key.
          </Text>
        </Card>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen
        scrollable
        contentContainerStyle={styles.screen}
        header={<AppHeader onBack={goBack} showAvatar={false} />}
      >
        <LoadingState message="Loading your profile…" />
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen
        scrollable
        contentContainerStyle={styles.screen}
        header={<AppHeader onBack={goBack} showAvatar={false} />}
      >
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Sign in to edit your profile</Text>
          <Text style={textStyles.bodyMuted}>
            Your name, bio and avatar are tied to your account.
          </Text>
          <Button
            variant="secondary"
            icon="person-outline"
            label="Go to sign in"
            onPress={() => router.navigate('/sign-in')}
            style={styles.stateAction}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <>
      <Screen
        scrollable
        contentContainerStyle={styles.screen}
        header={
          <AppHeader
            ref={headerRef}
            onBack={goBack}
            beforeBack={beforeBack}
            showAvatar={false}
          />
        }
      >
      <View style={styles.header}>
        <Text style={textStyles.title}>Edit profile</Text>
        <Text style={textStyles.bodyMuted}>
          Update how you appear across Walk the World.
        </Text>
      </View>

      <Card style={styles.avatarCard}>
        <View style={styles.previewWrap}>
          {pendingSelected && pendingAvatarAsset ? (
            <Image
              source={{ uri: pendingAvatarAsset.uri }}
              accessibilityLabel="Selected avatar preview"
              style={styles.previewImage}
            />
          ) : (
            <ProfileAvatar
              avatar={avatar}
              name={displayName || user.email}
              size={PREVIEW_SIZE}
            />
          )}
        </View>

        <View style={styles.avatarActions}>
          <Button
            variant="secondary"
            size="sm"
            icon="image-outline"
            label="Choose photo"
            onPress={handlePickPhoto}
            disabled={saving}
          />
          {avatar || pendingAvatarAsset || savedPhotoUrl ? (
            <Button
              variant="ghost"
              size="sm"
              icon="trash-outline"
              label="Remove"
              onPress={() => {
                setAvatar(null);
                setSavedPhotoUrl(null);
                setPendingAvatarAsset(null);
                setPendingSelected(false);
              }}
              disabled={saving}
            />
          ) : null}
        </View>

        <View style={styles.presetWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetRail}
            {...presetEdges.scrollProps}
          >
            {pendingAvatarAsset ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Use your new photo"
                accessibilityState={{ selected: pendingSelected }}
                disabled={saving}
                onPress={() => setPendingSelected(true)}
                style={({ pressed }) => [
                  styles.presetOption,
                  styles.photoOption,
                  {
                    borderColor: pendingSelected
                      ? colors.primary
                      : colors.border,
                    backgroundColor: colors.surfaceInset,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Image
                  source={{ uri: pendingAvatarAsset.uri }}
                  style={styles.presetImage}
                />
              </Pressable>
            ) : null}

            {savedPhotoUrl ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Use your uploaded photo"
                accessibilityState={{
                  selected: !pendingSelected && avatar === savedPhotoUrl,
                }}
                disabled={saving}
                onPress={() => {
                  setAvatar(savedPhotoUrl);
                  setPendingSelected(false);
                }}
                style={({ pressed }) => [
                  styles.presetOption,
                  styles.photoOption,
                  {
                    borderColor:
                      !pendingSelected && avatar === savedPhotoUrl
                        ? colors.primary
                        : colors.border,
                    backgroundColor: colors.surfaceInset,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Image
                  source={{ uri: savedPhotoUrl }}
                  style={styles.presetImage}
                />
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use your initial avatar"
              accessibilityState={{
                selected: !pendingSelected && !avatar,
              }}
              disabled={saving}
              onPress={() => {
                setAvatar(null);
                setPendingSelected(false);
              }}
              style={({ pressed }) => [
                styles.presetOption,
                {
                  borderColor:
                    !pendingSelected && !avatar
                      ? colors.primary
                      : colors.border,
                  backgroundColor: colors.surfaceInset,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.presetInitial, { color: colors.text }]}>
                {(displayName || user.email || 'W').trim().charAt(0).toUpperCase()}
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
                  accessibilityState={{ selected }}
                  disabled={saving}
                  onPress={() => {
                    setAvatar(value);
                    setPendingSelected(false);
                  }}
                  style={({ pressed }) => [
                    styles.presetOption,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: colors.surfaceInset,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <AvatarPresetIcon
                    preset={preset}
                    size={20}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        <ScrollEdgeShadow
          left={presetEdges.edges.left}
          right={presetEdges.edges.right}
          color={colors.surface}
        />
        </View>
        <Text style={textStyles.caption}>
          Pick a preset, use your initial, or upload a photo.
        </Text>
      </Card>

      <Card style={styles.formCard}>
        <FloatingInput
          label="Display name"
          value={displayName}
          onChangeText={value => {
            setDisplayName(value.slice(0, 20));
            setNameError(null);
          }}
          error={nameError ?? undefined}
          editable={!saving}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          maxLength={20}
          right={
            <Text
              style={{
                fontSize: 12,
                color:
                  displayName.length > 20 ? colors.error : colors.textMuted,
              }}
            >
              {displayName.length}/20
            </Text>
          }
        />
        <MultilineInput
          label="Bio"
          value={bio}
          onChangeText={setBio}
          editable={!saving}
          multiline
          maxLength={160}
          helper={`${bio.length}/160 characters`}
          colors={componentColors}
        />
        <View
          style={[
            styles.emailRow,
            {
              borderColor: colors.border,
              backgroundColor: colors.surfaceInset,
            },
          ]}
        >
          <Ionicons name="mail-outline" size={16} color={colors.textMuted} />
          <Text style={[textStyles.caption, styles.emailText]} numberOfLines={1}>
            {user.email}
          </Text>
          <Ionicons
            name="lock-closed-outline"
            size={14}
            color={colors.textDisabled}
          />
        </View>
      </Card>

      {error ? (
        <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
      ) : null}

      <View style={styles.actions}>
        <StatefulButton
          loadingText="Saving…"
          successText="Saved"
          errorText="Try again"
          block
          onPress={async () => {
            const failure = await handleSave();

            if (failure) {
              throw failure;
            }
          }}
        >
          Save changes
        </StatefulButton>
        <Button
          variant="ghost"
          label="Cancel"
          onPress={requestBack}
          disabled={saving}
          fullWidth
        />
      </View>
    </Screen>
    <AppDialog
      open={confirmLeave}
      onOpenChange={next => {
        if (!next) {
          setConfirmLeave(false);
        }
      }}
      tone="warning"
      title="Save your changes?"
      description="You have unsaved changes. Save them before you leave, or discard them."
      actions={[
        {
          label: 'Discard',
          role: 'destructive',
          onPress: () => {
            setConfirmLeave(false);
            discardConfirmedRef.current = true;
            if (headerRef.current?.pressBack) {
              headerRef.current.pressBack();
              return;
            }
            goBack();
          },
        },
        {
          label: 'Cancel',
          role: 'cancel',
        },
        {
          label: 'Save',
          role: 'primary',
          newRow: true,
          onPress: () => {
            setConfirmLeave(false);
            handleSave();
          },
        },
      ]}
    />
    </>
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
    header: {
      gap: spacing.xs,
      marginTop: responsive.isCompact ? spacing.md : spacing.lg,
    },
    stateCard: {
      marginTop: responsive.sectionGap,
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    stateAction: {
      marginTop: spacing.xs,
    },
    avatarCard: {
      marginTop: spacing.lg,
      alignItems: 'center',
      gap: spacing.md,
    },
    previewWrap: {
      marginTop: spacing.xs,
    },
    previewImage: {
      width: PREVIEW_SIZE,
      height: PREVIEW_SIZE,
      borderRadius: PREVIEW_SIZE / 2,
    },
    avatarActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    presetWrap: {
      alignSelf: 'stretch',
    },
    presetRail: {
      gap: spacing.sm,
      paddingVertical: 2,
    },
    presetOption: {
      width: responsive.touchTarget,
      height: responsive.touchTarget,
      borderRadius: responsive.touchTarget / 2,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoOption: {
      overflow: 'hidden',
    },
    presetImage: {
      width: '100%',
      height: '100%',
    },
    presetInitial: {
      fontSize: responsive.font(fontSizes.md),
      fontWeight: fontWeights.bold,
    },
    formCard: {
      marginTop: spacing.lg,
      gap: spacing.md,
    },
    emailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: responsive.touchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      borderWidth: 1,
    },
    emailText: {
      flex: 1,
      minWidth: 0,
    },
    errorText: {
      marginTop: spacing.md,
      color: colors.error,
    },
    actions: {
      marginTop: spacing.lg,
      gap: spacing.sm,
    },
    pressed: {
      opacity: 0.7,
    },
  });
