import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppHeader,
  Button,
  Card,
  Input,
  LoadingState,
  Screen,
} from '../../components';
import { ErrorText } from '../../components/ErrorText';
import { StatefulButton } from '../../components/ui/stateful-button';
import { useSectionBack } from '../../hooks/useSectionBack';
import { KitProvider } from '../../lib/kit';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontWeights, radii, spacing } from '../../theme';
import { AdminOnlyGate } from './AdminOnlyGate';
import { useAdminRouteDraft } from './AdminRouteDraftContext';
import {
  achievementAiPrompt,
  TRIGGER_AMOUNT_FIELDS,
  TRIGGER_TYPES,
  validateAchievementForm,
} from './achievementValidation';
import {
  createCatalogAchievement,
  fetchAchievementById,
  fetchOfficialLandmarks,
  updateCatalogAchievement,
  uploadAchievementArtwork,
} from './achievementsApi';
import { ConfirmActionDialog } from '../privacy/ConfirmActionDialog';

const TRIGGER_LABELS = {
  [TRIGGER_TYPES.STEPS_REACHED]: 'Steps reached',
  [TRIGGER_TYPES.MILEAGE_REACHED]: 'Mileage reached',
  [TRIGGER_TYPES.ACHIEVEMENTS_EARNED]: 'Achievements earned',
  [TRIGGER_TYPES.GOAL_MET]: 'Goal met',
};

const TRIGGER_ICONS = {
  [TRIGGER_TYPES.REACH_LANDMARK]: 'pin-outline',
  [TRIGGER_TYPES.STEPS_REACHED]: 'walk-outline',
  [TRIGGER_TYPES.MILEAGE_REACHED]: 'navigate-outline',
  [TRIGGER_TYPES.ACHIEVEMENTS_EARNED]: 'trophy-outline',
  [TRIGGER_TYPES.GOAL_MET]: 'flag-outline',
};

const TRIGGER_DESCRIPTIONS = {
  [TRIGGER_TYPES.REACH_LANDMARK]: 'Unlock when the walker reaches the landmark.',
  [TRIGGER_TYPES.STEPS_REACHED]: 'Unlock at a lifetime step total.',
  [TRIGGER_TYPES.MILEAGE_REACHED]: 'Unlock at a total walking distance.',
  [TRIGGER_TYPES.ACHIEVEMENTS_EARNED]: 'Unlock after earning other achievements.',
  [TRIGGER_TYPES.GOAL_MET]: 'Unlock after meeting a daily goal repeatedly.',
};

/**
 * Achievement creator (/create-achievement), shared by three entry points:
 * - Import Map route section  (source=draft)
 * - a draft landmark          (source=draft, landmarkId=<draft id>)
 * - Admin Settings            (source=standalone, saved to the catalog now)
 *
 * Only small identifiers travel in navigation params; the achievement being
 * built lives in local state and, in draft mode, in the shared route draft
 * on save — image bytes never go through navigation.
 */
export function CreateAchievementScreen() {
  const params = useLocalSearchParams();
  const source = Array.isArray(params.source) ? params.source[0] : params.source;
  const paramLandmarkId = Array.isArray(params.landmarkId)
    ? params.landmarkId[0]
    : params.landmarkId;
  const paramAchievementId = Array.isArray(params.achievementId)
    ? params.achievementId[0]
    : params.achievementId;
  const paramDraftAchievementId = Array.isArray(params.draftAchievementId)
    ? params.draftAchievementId[0]
    : params.draftAchievementId;
  const isDraftMode = source !== 'standalone';
  const isEditMode = Boolean(paramAchievementId || paramDraftAchievementId);

  const goBack = useSectionBack();
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const { user } = useAuth();
  const { draft, addDraftAchievement, updateDraftAchievement } = useAdminRouteDraft();

  const initialLandmarkId = isDraftMode ? (paramLandmarkId ?? '') : '';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [expReward, setExpReward] = useState('');
  const [triggerType, setTriggerType] = useState(
    initialLandmarkId ? TRIGGER_TYPES.REACH_LANDMARK : '',
  );
  const [triggerAmount, setTriggerAmount] = useState('');
  const [landmarkId, setLandmarkId] = useState(initialLandmarkId);
  const [imageAsset, setImageAsset] = useState(null);
  const [imageError, setImageError] = useState(null);
  const [errors, setErrors] = useState({});
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [saveState, setSaveState] = useState('idle');
  const [submitError, setSubmitError] = useState(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const savingRef = useRef(false);
  const copiedTimerRef = useRef(null);
  const headerRef = useRef(null);
  const discardConfirmedRef = useRef(false);
  const [loadingExisting, setLoadingExisting] = useState(isEditMode);
  const loadedExistingRef = useRef(false);
  const [existingImagePath, setExistingImagePath] = useState(null);
  const initialRef = useRef(null);

  useEffect(() => {
    if (!isEditMode || loadedExistingRef.current) return;

    const apply = (a) => {
      setName(a.name ?? '');
      setDescription(a.description ?? '');
      setExpReward(a.expReward == null ? '' : String(a.expReward));
      setTriggerType(a.triggerType ?? '');
      setTriggerAmount(a.triggerAmount == null ? '' : String(a.triggerAmount));
      setLandmarkId(a.landmarkId ?? '');
      const uri = a.image?.uri ?? a.image?.url ?? a.imageUrl ?? null;
      const path = a.imagePath ?? a.image?.path ?? null;
      if (uri || path) {
        setImageAsset({ uri: uri || '', base64: null, mimeType: null, existing: true });
        setExistingImagePath(path);
      } else {
        setImageAsset(null);
        setExistingImagePath(null);
      }
      initialRef.current = {
        name: a.name ?? '',
        description: a.description ?? '',
        expReward: a.expReward == null ? '' : String(a.expReward),
        triggerType: a.triggerType ?? '',
        triggerAmount: a.triggerAmount == null ? '' : String(a.triggerAmount),
        landmarkId: a.landmarkId ?? '',
        imageKey: uri || path || '',
      };
      loadedExistingRef.current = true;
      setLoadingExisting(false);
    };

    if (paramDraftAchievementId) {
      const found = draft.achievements.find((x) => x.id === paramDraftAchievementId);
      if (found) {
        apply(found);
      } else {
        setSubmitError('Draft achievement not found.');
        setLoadingExisting(false);
      }
      return;
    }

    if (paramAchievementId) {
      let cancelled = false;
      fetchAchievementById(paramAchievementId)
        .then((data) => {
          if (cancelled) return;
          apply(data);
        })
        .catch((err) => {
          if (cancelled) return;
          setSubmitError(err?.message || 'Could not load achievement.');
          setLoadingExisting(false);
        });
      return () => { cancelled = true; };
    }
  }, [isEditMode, paramAchievementId, paramDraftAchievementId, draft.achievements]);

  // Persisted landmarks are only needed for standalone reach triggers.
  const [officialLandmarks, setOfficialLandmarks] = useState(null);
  const [officialLandmarksError, setOfficialLandmarksError] = useState(null);

  useEffect(() => {
    if (isDraftMode || triggerType !== TRIGGER_TYPES.REACH_LANDMARK || officialLandmarks) {
      return undefined;
    }
    let cancelled = false;
    fetchOfficialLandmarks()
      .then((landmarks) => {
        if (!cancelled) {
          setOfficialLandmarks(landmarks);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setOfficialLandmarksError(error.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDraftMode, triggerType, officialLandmarks]);

  useEffect(() => () => {
    if (copiedTimerRef.current) {
      clearTimeout(copiedTimerRef.current);
    }
  }, []);

  const draftLandmarks = draft.landmarks;
  const selectedDraftLandmark = draftLandmarks.find(
    (landmark) => landmark.id === landmarkId,
  );
  const selectedOfficialLandmark = (officialLandmarks ?? []).find(
    (landmark) => landmark.id === landmarkId,
  );
  const selectedLandmarkName = isDraftMode
    ? selectedDraftLandmark?.name
    : selectedOfficialLandmark?.name;
  const originatingLandmark = paramLandmarkId
    ? draftLandmarks.find((landmark) => landmark.id === paramLandmarkId)
    : null;

  const isDirty = isEditMode && initialRef.current
    ? (
      name !== initialRef.current.name ||
      description !== initialRef.current.description ||
      expReward !== initialRef.current.expReward ||
      triggerType !== initialRef.current.triggerType ||
      triggerAmount !== initialRef.current.triggerAmount ||
      (landmarkId || '') !== (initialRef.current.landmarkId || '') ||
      (imageAsset?.uri || '') !== (initialRef.current.imageKey || '')
    )
    : (
      Boolean(name.trim() || description.trim() || expReward.trim()) ||
      Boolean(triggerType || triggerAmount.trim() || imageAsset) ||
      landmarkId !== initialLandmarkId
    );

  const prompt = useMemo(() => achievementAiPrompt(name), [name]);

  const triggerOptions = useMemo(() => {
    const reachLabel = selectedLandmarkName
      ? `Reach ${selectedLandmarkName}`
      : 'Reach a landmark';
    return [
      { type: TRIGGER_TYPES.REACH_LANDMARK, label: reachLabel },
      ...Object.entries(TRIGGER_LABELS).map(([type, label]) => ({ type, label })),
    ];
  }, [selectedLandmarkName]);

  const selectedTriggerLabel =
    triggerOptions.find((option) => option.type === triggerType)?.label ??
    'Choose a trigger';

  const amountField = TRIGGER_AMOUNT_FIELDS[triggerType];

  const requestBack = () => {
    if (saveState === 'loading') {
      return;
    }
    if (isDirty && saveState !== 'success') {
      setConfirmDiscard(true);
      return;
    }
    goBack();
  };

  // Prevent the header back-button exit animation when we are going to show
  // the discard confirmation instead of actually navigating away.
  const beforeBack = () => {
    if (discardConfirmedRef.current) {
      return;
    }
    if (saveState === 'loading') {
      return false;
    }
    if (isDirty && saveState !== 'success') {
      setConfirmDiscard(true);
      return false;
    }
  };

  const handleSelectTrigger = (type) => {
    setTriggerType(type);
    // Never carry an amount across to a different trigger.
    setTriggerAmount('');
    setTriggerOpen(false);
    setErrors((prev) => ({ ...prev, triggerType: undefined, triggerAmount: undefined }));
  };

  const handlePickImage = async () => {
    if (savingRef.current) {
      return;
    }
    setImageError(null);
    try {
      if (Platform.OS !== 'web') {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setImageError('Photo access is needed to choose artwork.');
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
        setImageError('Could not read the selected image.');
        return;
      }
      setImageAsset({
        uri: asset.uri,
        base64: asset.base64,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    } catch (error) {
      setImageError(error?.message ?? 'Could not add that image.');
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await Clipboard.setStringAsync(prompt);
      setPromptCopied(true);
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = setTimeout(() => setPromptCopied(false), 2000);
    } catch {
      setPromptCopied(false);
    }
  };

  const handleSave = async () => {
    if (savingRef.current || saveState === 'success') {
      return;
    }
    const { errors: validationErrors, amount, name: validName, description: validDescription, expReward: validExp } =
      validateAchievementForm({
        name,
        description,
        expReward,
        triggerType,
        triggerAmount,
        landmarkId: triggerType === TRIGGER_TYPES.REACH_LANDMARK ? landmarkId : null,
      });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length) {
      return;
    }

    savingRef.current = true;
    setSaveState('loading');
    setSubmitError(null);

    try {
      const isReach = triggerType === TRIGGER_TYPES.REACH_LANDMARK;
      const resolvedLandmarkId = isReach ? landmarkId : null;

      if (paramDraftAchievementId) {
        updateDraftAchievement(paramDraftAchievementId, {
          name: validName,
          description: validDescription,
          expReward: validExp,
          triggerType,
          triggerAmount: amount,
          landmarkId: resolvedLandmarkId,
          image: imageAsset
            ? (imageAsset.base64
              ? { kind: 'local', asset: imageAsset, uri: imageAsset.uri }
              : (imageAsset.existing
                ? { kind: 'remote', path: existingImagePath, url: imageAsset.uri || null }
                : null))
            : null,
        });
      } else if (isDraftMode) {
        addDraftAchievement({
          name: validName,
          description: validDescription,
          expReward: validExp,
          triggerType,
          triggerAmount: amount,
          landmarkId: resolvedLandmarkId,
          image: imageAsset
            ? { kind: 'local', asset: imageAsset, uri: imageAsset.uri }
            : null,
        });
      } else {
        let imagePath = existingImagePath ?? null;
        if (imageAsset?.base64) {
          const uploaded = await uploadAchievementArtwork(
            imageAsset,
            `standalone-${user?.id ?? 'admin'}-${paramAchievementId || Date.now()}`,
          );
          imagePath = uploaded.path;
        } else if (!imageAsset) {
          imagePath = null;
        }

        if (paramAchievementId) {
          await updateCatalogAchievement(paramAchievementId, {
            name: validName,
            description: validDescription,
            imagePath,
            expReward: validExp,
            triggerType,
            triggerAmount: amount,
            landmarkId: resolvedLandmarkId,
          });
        } else {
          await createCatalogAchievement({
            name: validName,
            description: validDescription,
            imagePath,
            expReward: validExp,
            triggerType,
            triggerAmount: amount,
            landmarkId: resolvedLandmarkId,
          });
        }
      }
      setSaveState('success');
      toast.success(
        paramDraftAchievementId
          ? 'Draft achievement updated'
          : isEditMode
            ? 'Achievement updated'
            : (isDraftMode ? 'Achievement added to route' : 'Achievement saved')
      );
      setTimeout(() => goBack(), 650);
    } catch (error) {
      setSubmitError(error.message);
      setSaveState('error');
    } finally {
      savingRef.current = false;
    }
  };

  if (isDraftMode && !draft.geometry && !paramDraftAchievementId) {
    return (
      <AdminOnlyGate>
        <Screen
          contentContainerStyle={styles.screen}
          header={<AppHeader onBack={goBack} />}
        >
          <View style={styles.section}>
            <Card style={styles.cardBlock}>
              <Text style={textStyles.subheading}>No route in progress</Text>
              <Text style={textStyles.bodyMuted}>
                Achievements created here attach to the route you are
                importing. Go back to Import Map, import a KML file, then add
                achievements from there — or use Admin Settings to create a
                standalone achievement.
              </Text>
              <Button
                variant="secondary"
                label="Go back"
                icon="arrow-back"
                onPress={goBack}
              />
            </Card>
          </View>
        </Screen>
      </AdminOnlyGate>
    );
  }

  if (isEditMode && loadingExisting) {
    return (
      <AdminOnlyGate>
        <Screen
          contentContainerStyle={styles.screen}
          header={<AppHeader onBack={goBack} />}
        >
          <View style={styles.section}>
            <LoadingState message="Loading achievement…" />
          </View>
        </Screen>
      </AdminOnlyGate>
    );
  }

  if (isEditMode && !loadingExisting && !initialRef.current) {
    return (
      <AdminOnlyGate>
        <Screen
          contentContainerStyle={styles.screen}
          header={<AppHeader onBack={goBack} />}
        >
          <View style={styles.section}>
            <Card style={styles.cardBlock}>
              <Text style={textStyles.subheading}>Achievement not found</Text>
              <Text style={textStyles.bodyMuted}>
                {submitError || 'This achievement could not be loaded.'}
              </Text>
              <Button variant="secondary" label="Go back" icon="arrow-back" onPress={goBack} />
            </Card>
          </View>
        </Screen>
      </AdminOnlyGate>
    );
  }

  const renderLandmarkChoices = () => {
    if (isDraftMode) {
      if (!draftLandmarks.length) {
        return (
          <ErrorText message="This route has no landmarks yet. Add one in the full-screen map editor first." />
        );
      }
      return (
        <View style={styles.chipRow}>
          {draftLandmarks.map((landmark) => {
            const isActive = landmarkId === landmark.id;
            return (
              <Pressable
                key={landmark.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={landmark.name || 'Untitled landmark'}
                onPress={() => setLandmarkId(landmark.id)}
                style={({ pressed }) => [
                  styles.chip,
                  isActive && styles.chipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipLabel,
                    { color: isActive ? colors.primary : colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {landmark.name || 'Untitled landmark'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      );
    }

    if (officialLandmarksError) {
      return (
        <ErrorText message={officialLandmarksError} />
      );
    }
    if (!officialLandmarks) {
      return <LoadingState message="Loading landmarks…" />;
    }
    if (!officialLandmarks.length) {
      return (
        <Text style={textStyles.caption}>
          No official landmarks exist yet. Import a route with landmarks
          first.
        </Text>
      );
    }
    return officialLandmarks.map((landmark) => {
      const isActive = landmarkId === landmark.id;
      return (
        <Pressable
          key={landmark.id}
          accessibilityRole="button"
          accessibilityState={{ selected: isActive }}
          accessibilityLabel={landmark.name}
          onPress={() => setLandmarkId(landmark.id)}
          style={({ pressed }) => [
            styles.landmarkRow,
            isActive && styles.landmarkRowActive,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.landmarkRowText}>
            <Text style={textStyles.body} numberOfLines={1}>
              {landmark.name}
            </Text>
            {landmark.routeTitle ? (
              <Text style={textStyles.caption} numberOfLines={1}>
                {landmark.routeTitle}
              </Text>
            ) : null}
          </View>
          {isActive ? (
            <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
          ) : null}
        </Pressable>
      );
    });
  };

  return (
    <AdminOnlyGate>
      <Screen
        scrollable
        contentContainerStyle={styles.screen}
        header={<AppHeader ref={headerRef} onBack={goBack} beforeBack={beforeBack} />}
      >
        <Card style={styles.mainCard}>
          <View style={styles.artworkRow}>
            {imageAsset ? (
              <View style={styles.artworkSelected}>
                <Image
                  source={{ uri: imageAsset.uri }}
                  style={styles.artworkPreview}
                  resizeMode="contain"
                />
                <View style={styles.artworkActions}>
                  <Text style={[textStyles.subheading, styles.centeredArtworkText]}>
                    Badge artwork
                  </Text>
                  <Text style={[textStyles.caption, styles.centeredArtworkText]}>
                    This is how the badge will appear to walkers.
                  </Text>
                  <View style={styles.imageButtons}>
                    <Button
                      size="sm"
                      variant="secondary"
                      label="Replace image"
                      icon="image-outline"
                      onPress={handlePickImage}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      label="Remove"
                      icon="trash-outline"
                      iconColor={colors.error}
                      textStyle={{ color: colors.error }}
                      onPress={() => setImageAsset(null)}
                    />
                  </View>
                  {imageError ? <ErrorText message={imageError} /> : null}
                </View>
              </View>
            ) : (
              <View style={[styles.artworkDrop, styles.artworkPlaceholder]}>
                <Ionicons name="trophy-outline" size={44} color={colors.primary} />
                <Text style={[textStyles.subheading, { textAlign: 'center' }]}>
                  Upload achievement artwork
                </Text>
                <Text style={[textStyles.caption, { textAlign: 'center' }]}>
                  Square artwork with a transparent background.
                </Text>
                <Button
                  size="sm"
                  variant="secondary"
                  label="Choose image"
                  icon="image-outline"
                  onPress={handlePickImage}
                />
                {imageError ? <ErrorText message={imageError} /> : null}
              </View>
            )}
          </View>

          <View style={styles.aiBlock}>
            <View style={styles.aiHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: aiOpen }}
                accessibilityLabel="Using AI?"
                onPress={() => setAiOpen((open) => !open)}
                style={({ pressed }) => [styles.aiHeaderLeft, pressed && styles.pressed]}
              >
                <View style={styles.aiHeaderIcon}>
                  <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
                </View>
                <Text style={textStyles.label}>Using AI?</Text>
              </Pressable>
              <View style={styles.aiHeaderActions}>
                <Button
                  size="xs"
                  variant="secondary"
                  label={promptCopied ? 'Copied' : 'Copy Prompt'}
                  icon={promptCopied ? 'checkmark' : 'copy-outline'}
                  onPress={handleCopyPrompt}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={aiOpen ? 'Collapse prompt' : 'Expand prompt'}
                  onPress={() => setAiOpen((open) => !open)}
                  hitSlop={8}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <Ionicons
                    name={aiOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>
            </View>
            {aiOpen ? (
              <View style={styles.aiBody}>
                <View style={styles.promptBox}>
                  <Text selectable style={textStyles.body}>
                    {prompt}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.sectionDivider} />

          <Input
            label="Achievement name"
            placeholder="e.g. Plymouth Rock Pilgrim"
            value={name}
            onChangeText={setName}
            maxLength={120}
            error={errors.name}
          />
          <Input
            label="Description"
            placeholder="What the walker earns this for…"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            style={styles.multiline}
            error={errors.description}
          />
          <Input
            label="EXP reward"
            placeholder="0"
            value={expReward}
            onChangeText={(v) => setExpReward(v.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            error={errors.expReward}
            left={<Ionicons name="flash-outline" size={18} color={colors.success || '#22C55E'} />}
          />

          {originatingLandmark ? (
            <View style={styles.landmarkBanner}>
              <Ionicons name="pin" size={16} color={colors.primary} />
              <Text style={[textStyles.body, styles.landmarkBannerText]} numberOfLines={1}>
                Attached to{' '}
                <Text style={styles.landmarkBannerName}>
                  {originatingLandmark.name?.trim()
                    ? originatingLandmark.name
                    : 'the selected landmark'}
                </Text>
              </Text>
            </View>
          ) : null}
          <View style={styles.fieldBlock}>
            <Text style={textStyles.label}>Trigger</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Trigger: ${selectedTriggerLabel}`}
              accessibilityState={{ expanded: triggerOpen }}
              onPress={() => setTriggerOpen((open) => !open)}
              style={({ pressed }) => [
                styles.dropdown,
                triggerOpen && styles.dropdownOpen,
                pressed && styles.pressed,
              ]}
            >
              {triggerType ? (
                <Ionicons
                  name={TRIGGER_ICONS[triggerType]}
                  size={18}
                  color={colors.primary}
                />
              ) : null}
              <Text
                style={[
                  styles.dropdownLabel,
                  {
                    color: triggerType ? colors.text : colors.textMuted,
                  },
                ]}
                numberOfLines={1}
              >
                {selectedTriggerLabel}
              </Text>
              <Ionicons
                name={triggerOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textMuted}
              />
            </Pressable>
            {errors.triggerType ? (
              <ErrorText message={errors.triggerType} />
            ) : null}
            {triggerOpen ? (
              <View style={styles.dropdownList}>
                {triggerOptions.map((option) => {
                  const isActive = triggerType === option.type;
                  return (
                    <Pressable
                      key={option.type}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={option.label}
                      onPress={() => handleSelectTrigger(option.type)}
                      style={({ pressed }) => [
                        styles.dropdownOption,
                        isActive && styles.dropdownOptionActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name={TRIGGER_ICONS[option.type]}
                        size={18}
                        color={isActive ? colors.primary : colors.textMuted}
                      />
                      <View style={styles.dropdownOptionText}>
                        <Text
                          style={[
                            styles.dropdownOptionLabel,
                            {
                              color: isActive ? colors.primary : colors.text,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {option.label}
                        </Text>
                        <Text style={textStyles.caption} numberOfLines={1}>
                          {TRIGGER_DESCRIPTIONS[option.type]}
                        </Text>
                      </View>
                      {isActive ? (
                        <Ionicons name="checkmark" size={18} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          {triggerType === TRIGGER_TYPES.REACH_LANDMARK ? (
            <View style={styles.fieldBlock}>
              <Text style={textStyles.label}>Landmark</Text>
              {renderLandmarkChoices()}
              {errors.landmarkId ? (
                <ErrorText message={errors.landmarkId} />
              ) : null}
            </View>
          ) : null}

          {amountField ? (
            <Input
              label={amountField.label}
              placeholder="0"
              value={triggerAmount}
              onChangeText={setTriggerAmount}
              keyboardType={
                amountField.integer ? 'numeric' : 'decimal-pad'
              }
              hint={amountField.hint}
              error={errors.triggerAmount}
            />
          ) : null}
        </Card>

        <View style={[styles.section, styles.actionBlock]}>
          <KitProvider scheme={theme.mode}>
            <StatefulButton
              block
              size="lg"
              color={colors.primary}
              state={saveState}
              loadingText="Saving…"
              successText={isEditMode ? 'Changes published' : 'Achievement saved'}
              errorText="Try again"
              onPress={handleSave}
            >
              {isEditMode ? 'Publish changes' : 'Create Achievement'}
            </StatefulButton>
          </KitProvider>
          {submitError && saveState === 'error' ? (
            <ErrorText message={submitError} />
          ) : null}
          <Button
            variant="ghost"
            label="Cancel"
            disabled={saveState === 'loading'}
            onPress={requestBack}
          />
        </View>
      </Screen>

      <ConfirmActionDialog
        visible={confirmDiscard}
        title="Discard this achievement?"
        description="You have unsaved changes. Discard them and leave without saving?"
        confirmLabel="Discard"
        tone="destructive"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          discardConfirmedRef.current = true;
          if (headerRef.current?.pressBack) {
            headerRef.current.pressBack();
            return;
          }
          goBack();
        }}
      />
    </AdminOnlyGate>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    screen: {
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
      paddingBottom: spacing.xxl,
      gap: spacing.xl,
    },
    section: {
      gap: spacing.md,
    },
    actionBlock: {
      marginTop: -spacing.sm,
    },
    cardBlock: {
      gap: spacing.md,
    },
    mainCard: {
      gap: spacing.md,
    },
    sectionDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
    },
    aiBlock: {
      gap: spacing.sm,
    },
    artworkRow: {
      gap: spacing.md,
    },
    artworkSelected: {
      alignItems: 'center',
      gap: spacing.md,
      ...(responsive.isTabletUp
        ? { flexDirection: 'row', alignItems: 'flex-start' }
        : null),
    },
    artworkPreview: {
      width: responsive.isTabletUp ? 172 : 148,
      height: responsive.isTabletUp ? 172 : 148,
      borderRadius: radii.lg,
    },
    artworkPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderStyle: 'dashed',
      backgroundColor: colors.surfaceInset,
    },
    artworkDrop: {
      width: '100%',
      minHeight: 170,
      padding: spacing.lg,
      gap: spacing.sm,
      borderRadius: radii.lg,
    },
    artworkActions: {
      flex: 1,
      minWidth: 0,
      alignItems: 'center',
      gap: 4,
      ...(responsive.isTabletUp ? { alignItems: 'flex-start' } : null),
    },
    centeredArtworkText: {
      textAlign: 'center',
      ...(responsive.isTabletUp ? { textAlign: 'left' } : null),
    },
    landmarkBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    landmarkBannerText: {
      flex: 1,
      minWidth: 0,
    },
    landmarkBannerName: {
      color: colors.primary,
      fontWeight: fontWeights.semibold,
    },
    dropdownOptionText: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    aiHeaderIcon: {
      width: 32,
      height: 32,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    fieldBlock: {
      gap: 6,
    },
    multiline: {
      minHeight: 72,
      textAlignVertical: 'top',
    },
    imageRow: {
      flexDirection: 'row',
      gap: spacing.md,
      alignItems: 'flex-start',
    },
    imagePreview: {
      width: 88,
      height: 88,
      borderRadius: radii.md,
      backgroundColor: colors.surfaceInset,
    },
    imagePlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    imageActions: {
      flex: 1,
      minWidth: 0,
      gap: 4,
    },
    imageButtons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    dropdown: {
      minHeight: responsive.touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceInset,
    },
    dropdownOpen: {
      borderColor: colors.primary,
    },
    dropdownLabel: {
      flex: 1,
      fontSize: 15,
    },
    dropdownList: {
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    dropdownOption: {
      minHeight: responsive.touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    dropdownOptionActive: {
      backgroundColor: colors.surfaceInset,
    },
    dropdownOptionLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: fontWeights.medium,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    chip: {
      minHeight: 38,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      maxWidth: '100%',
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceInset,
    },
    chipLabel: {
      fontSize: 13,
      fontWeight: fontWeights.medium,
    },
    landmarkRow: {
      minHeight: responsive.touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    landmarkRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceInset,
    },
    landmarkRowText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    aiCard: {
      gap: spacing.sm,
    },
    aiHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    aiHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flex: 1,
      minWidth: 0,
    },
    aiHeaderActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    aiBody: {
      gap: spacing.md,
    },
    promptBox: {
      padding: spacing.md,
      borderRadius: radii.md,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    errorText: { flex: 1,
      color: colors.error,
    },
    successText: {
      color: colors.success,
    },
    pressed: {
      opacity: 0.85,
    },
  });
