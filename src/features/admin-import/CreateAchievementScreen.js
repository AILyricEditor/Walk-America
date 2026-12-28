import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
  AppBottomSheet,
  AppHeader,
  Button,
  Card,
  Input,
  LoadingState,
  Screen,
} from '../../components';
import { Select } from '../../components/ui/select';
import { ErrorText } from '../../components/ErrorText';
import { StatefulButton } from '../../components/ui/stateful-button';
import { toast } from '../../components/ui/toast';
import { useSectionBack } from '../../hooks/useSectionBack';
import { KitProvider } from '../../lib/kit';
import { darkColors, lightColors } from '../../theme';

function kitColors(colors) {
  return {
    background: colors.background,
    foreground: colors.text,
    card: colors.surface,
    cardForeground: colors.text,
    popover: colors.surface,
    muted: colors.surfaceInset,
    mutedForeground: colors.textMuted,
    border: colors.border,
    input: colors.border,
    primary: colors.primary,
    primaryForeground: colors.onPrimary,
    secondary: colors.surfaceElevated,
    secondaryForeground: colors.text,
    accent: colors.primary,
    accentForeground: colors.onPrimary,
    success: colors.success,
    warning: colors.warning,
    danger: colors.error,
    dangerForeground: colors.onPrimary,
    ring: colors.primary,
    overlay: 'rgba(0, 0, 0, 0.42)',
  };
}
const KIT_COLORS = { light: kitColors(lightColors), dark: kitColors(darkColors) };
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
  getTriggerDefinition,
  getTriggersForCategory,
  TRIGGER_AMOUNT_FIELDS,
  TRIGGER_CATEGORIES,
  TRIGGER_TYPES,
  validateAchievementForm,
} from './achievementValidation';
import {
  createAchievementDraft,
  createCatalogAchievement,
  deleteAchievementDraft,
  fetchAchievementById,
  fetchAchievementDraftById,
  fetchOfficialLandmarks,
  updateAchievementDraft,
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
  [TRIGGER_TYPES.REACH_ANY_LANDMARK]: 'location-outline',
  [TRIGGER_TYPES.REACH_LANDMARKS_COUNT]: 'pin-outline',
  [TRIGGER_TYPES.REACH_UNIQUE_LANDMARKS_COUNT]: 'map-outline',
  [TRIGGER_TYPES.VISIT_STATES_COUNT]: 'globe-outline',
  [TRIGGER_TYPES.STEPS_REACHED]: 'walk-outline',
  [TRIGGER_TYPES.MILEAGE_REACHED]: 'navigate-outline',
  [TRIGGER_TYPES.DAILY_STEPS]: 'walk-outline',
  [TRIGGER_TYPES.DAILY_MILES]: 'speedometer-outline',
  [TRIGGER_TYPES.WEEKLY_MILES]: 'calendar-outline',
  [TRIGGER_TYPES.MONTHLY_MILES]: 'calendar-number-outline',
  [TRIGGER_TYPES.ROUTE_PERCENT]: 'pie-chart-outline',
  [TRIGGER_TYPES.STREAK_DAYS]: 'flame-outline',
  [TRIGGER_TYPES.TOTAL_WALK_DAYS]: 'today-outline',
  [TRIGGER_TYPES.DAYS_IN_WEEK]: 'calendar-outline',
  [TRIGGER_TYPES.DAYS_IN_MONTH]: 'calendar-clear-outline',
  [TRIGGER_TYPES.GOAL_MET]: 'flag-outline',
  [TRIGGER_TYPES.GOALS_COMPLETED]: 'checkmark-done-outline',
  [TRIGGER_TYPES.ACHIEVEMENTS_EARNED]: 'trophy-outline',
  [TRIGGER_TYPES.EARN_EXP]: 'flash-outline',
  [TRIGGER_TYPES.ROUTES_COMPLETED]: 'trail-sign-outline',
  [TRIGGER_TYPES.COMPLETE_ROUTE]: 'ribbon-outline',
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
 * on save â€” image bytes never go through navigation.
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
  const paramDraftId = Array.isArray(params.draftId)
    ? params.draftId[0]
    : params.draftId;
  const isDraftMode = source !== 'standalone';
  const isCatalogEdit = Boolean(paramAchievementId);
  const isDraftEdit = Boolean(paramDraftAchievementId);
  const isSavedDraftMode = Boolean(paramDraftId);
  const isEditMode = isCatalogEdit || isDraftEdit || isSavedDraftMode;

  const goBack = useSectionBack();
  const router = useRouter();
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const { user } = useAuth();
  const { draft, addDraftAchievement, updateDraftAchievement } = useAdminRouteDraft();

  const initialLandmarkId = isDraftMode ? (paramLandmarkId ?? '') : '';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [expReward, setExpReward] = useState('');
  const [triggerCategory, setTriggerCategory] = useState(
    initialLandmarkId ? 'location' : ''
  );
  const [triggerType, setTriggerType] = useState(
    initialLandmarkId ? TRIGGER_TYPES.REACH_LANDMARK : '',
  );
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [triggerSheetCategory, setTriggerSheetCategory] = useState(null);
  const [triggerSheetOpen, setTriggerSheetOpen] = useState(false);
  const categorySheetOpenIntentRef = useRef(false);
  const [categorySheetKey, setCategorySheetKey] = useState(0);
  const [triggerAmount, setTriggerAmount] = useState('');
  const [landmarkId, setLandmarkId] = useState(initialLandmarkId);
  const [imageAsset, setImageAsset] = useState(null);
  const [imageError, setImageError] = useState(null);
  const [errors, setErrors] = useState({});
  const [aiOpen, setAiOpen] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [saveState, setSaveState] = useState('idle');
  const [draftSaveState, setDraftSaveState] = useState('idle');
  const [savedDraftId, setSavedDraftId] = useState(paramDraftId || null);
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
      const loadedType = a.triggerType ?? '';
      const loadedDef = getTriggerDefinition(loadedType);
      setTriggerCategory(loadedDef?.category ?? (loadedType ? 'location' : ''));
      setTriggerType(loadedType);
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

    if (paramDraftId) {
      let cancelled = false;
      fetchAchievementDraftById(paramDraftId)
        .then((data) => {
          if (cancelled) return;
          setSavedDraftId(data.id);
          apply(data);
        })
        .catch((err) => {
          if (cancelled) return;
          setSubmitError(err?.message || 'Could not load achievement draft.');
          setLoadingExisting(false);
        });
      return () => { cancelled = true; };
    }
  }, [isEditMode, paramAchievementId, paramDraftAchievementId, paramDraftId, draft.achievements]);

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

  const triggerCategoryOptions = useMemo(
    () => TRIGGER_CATEGORIES.map((c) => ({ label: c.label, value: c.value })),
    []
  );

  const triggerTypeOptions = useMemo(() => {
    const defs = getTriggersForCategory(triggerCategory);
    return defs.map((d) => ({
      label: d.value === TRIGGER_TYPES.REACH_LANDMARK && selectedLandmarkName
        ? `Reach ${selectedLandmarkName}`
        : d.label,
      value: d.value,
      description: d.description,
    }));
  }, [triggerCategory, selectedLandmarkName]);

  const selectedTriggerDef = getTriggerDefinition(triggerType);
  const selectedTriggerLabel = selectedTriggerDef
    ? (selectedTriggerDef.value === TRIGGER_TYPES.REACH_LANDMARK && selectedLandmarkName
      ? `Reach ${selectedLandmarkName}`
      : selectedTriggerDef.label)
    : '';

  const activePickerCategory = triggerSheetCategory;
  const activePickerCategoryLabel = TRIGGER_CATEGORIES.find((c) => c.value === activePickerCategory)?.label || 'Trigger';
  const pickerTriggerOptions = getTriggersForCategory(activePickerCategory);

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

  const handleSelectCategory = (category) => {
    setTriggerCategory(category);
    setTriggerType('');
    setTriggerAmount('');
    setErrors((prev) => ({ ...prev, triggerType: undefined, triggerAmount: undefined, landmarkId: undefined }));
  };

  const handleSelectTrigger = (type) => {
    setTriggerType(type);
    // Never carry an amount across to a different trigger.
    setTriggerAmount('');
    if (type !== TRIGGER_TYPES.REACH_LANDMARK) {
      setLandmarkId(initialLandmarkId || '');
    }
    setErrors((prev) => ({ ...prev, triggerType: undefined, triggerAmount: undefined, landmarkId: undefined }));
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

  const handleSaveDraft = async () => {
    if (savingRef.current || saveState === 'success' || draftSaveState === 'loading') {
      return;
    }
    if (isDraftMode || isCatalogEdit) {
      return;
    }

    savingRef.current = true;
    setDraftSaveState('loading');
    setSubmitError(null);

    try {
      let imagePath = existingImagePath ?? null;
      if (imageAsset?.base64) {
        const uploadKey = savedDraftId || `draft-${user?.id ?? 'admin'}-${Date.now()}`;
        const uploaded = await uploadAchievementArtwork(imageAsset, `achievement-draft-${uploadKey}`);
        imagePath = uploaded.path;
      } else if (!imageAsset) {
        imagePath = null;
      }

      const payload = {
        name,
        description,
        imagePath,
        expReward,
        triggerType,
        triggerAmount,
        landmarkId: triggerType === TRIGGER_TYPES.REACH_LANDMARK ? (landmarkId || null) : null,
      };

      const saved = savedDraftId
        ? await updateAchievementDraft(savedDraftId, payload)
        : await createAchievementDraft(payload);

      setSavedDraftId(saved.id);
      setExistingImagePath(saved.imagePath ?? imagePath ?? null);
      if (saved.imageUrl || imagePath) {
        setImageAsset((prev) =>
          prev
            ? { ...prev, base64: null, existing: true, uri: prev.uri || saved.imageUrl || '' }
            : prev
        );
      }
      initialRef.current = {
        name,
        description,
        expReward,
        triggerType,
        triggerAmount,
        landmarkId: triggerType === TRIGGER_TYPES.REACH_LANDMARK ? (landmarkId || '') : '',
        imageKey: saved.imageUrl || saved.imagePath || imagePath || '',
      };
      setDraftSaveState('success');
      toast.success('Draft saved');
      setTimeout(() => router.replace('/achievements'), 650);
    } catch (error) {
      setSubmitError(error?.message || 'Could not save the achievement draft.');
      setDraftSaveState('error');
    } finally {
      savingRef.current = false;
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
    setDraftSaveState('idle');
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

        if (savedDraftId && !paramAchievementId && !isDraftMode) {
          try {
            await deleteAchievementDraft(savedDraftId);
          } catch {
            // Draft cleanup is best-effort; the achievement was already published.
          }
        }
      }
      setSaveState('success');
      const isRouteDraftFlow = Boolean(paramDraftAchievementId) || isDraftMode;
      toast.success(
        paramDraftAchievementId
          ? 'Achievement added to route'
          : isCatalogEdit
            ? 'Achievement updated'
            : (isDraftMode ? 'Achievement added to route' : 'Achievement saved')
      );
      setTimeout(() => {
        if (isRouteDraftFlow) {
          goBack();
        } else {
          router.replace('/achievements');
        }
      }, 650);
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
                achievements from there â€” or use Admin Settings to create a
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
            <LoadingState message="Loading achievementâ€¦" />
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

  return (
    <AdminOnlyGate>
      <Screen
        scrollable
        contentContainerStyle={styles.screen}
        header={<AppHeader ref={headerRef} onBack={goBack} beforeBack={beforeBack} />}
      >
        <KitProvider scheme={theme.mode} radius={radii.md} colors={KIT_COLORS}>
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
                  <View style={styles.imageButtons}>
                    <Button
                      size="xs"
                      variant="secondary"
                      label="Replace image"
                      icon="image-outline"
                      onPress={handlePickImage}
                    />
                    <Button
                      size="xs"
                      variant="destructive"
                      label="Remove"
                      icon="trash-outline"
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
                  label="Prompt"
                  icon="copy-outline"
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
              <Text selectable style={[textStyles.body, styles.promptTextBlock]}>
                {prompt}
              </Text>
            ) : null}
          </View>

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
            placeholder="What the walker earns this forâ€¦"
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
              accessibilityLabel="Choose trigger"
              onPress={() => {
                categorySheetOpenIntentRef.current = true;
                setTriggerSheetCategory(null);
                setTriggerSheetOpen(false);
                setCategorySheetKey((k) => k + 1);
                setCategorySheetOpen(true);
              }}
              style={({ pressed, hovered }) => [
                styles.triggerField,
                {
                  borderColor: errors.triggerType
                    ? colors.error
                    : categorySheetOpen
                      ? colors.primary
                      : hovered
                        ? colors.textMuted
                        : colors.border,
                  backgroundColor: colors.surfaceInset,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.triggerFieldText, { color: selectedTriggerLabel ? colors.text : colors.textMuted }]} numberOfLines={1}>
                {selectedTriggerLabel || 'Choose a trigger'}
              </Text>
              <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
            </Pressable>
            {errors.triggerType ? <ErrorText message={errors.triggerType} /> : null}
          </View>

          {triggerType === TRIGGER_TYPES.REACH_LANDMARK ? (
            isDraftMode ? (
              draftLandmarks.length ? (
                <Select
                  label="Landmark"
                  presentation="sheet"
                  floatingLabel={false}
                  surface={colors.surfaceInset}
                  accent={colors.primary} fieldStyle={{ backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, height: 48 }}
                  options={draftLandmarks.map((lm) => ({
                    label: lm.name || 'Untitled landmark',
                    value: lm.id,
                  }))}
                  value={landmarkId || null}
                  onValueChange={(val) => setLandmarkId(val)}
                  placeholder="Choose a landmark"
                  error={errors.landmarkId}
                />
              ) : (
                <View style={styles.fieldBlock}>
                  <Text style={textStyles.label}>Landmark</Text>
                  <ErrorText message="This route has no landmarks yet. Add one in the full-screen map editor first." />
                </View>
              )
            ) : officialLandmarksError ? (
              <View style={styles.fieldBlock}>
                <Text style={textStyles.label}>Landmark</Text>
                <ErrorText message={officialLandmarksError} />
              </View>
            ) : !officialLandmarks ? (
              <View style={styles.fieldBlock}>
                <Text style={textStyles.label}>Landmark</Text>
                <LoadingState message="Loading landmarksâ€¦" />
              </View>
            ) : officialLandmarks.length ? (
              <Select
                label="Landmark"
                presentation="sheet"
                showClose
                labelStyle={textStyles.label}
                floatingLabel={false}
                searchable
                surface={colors.surfaceInset}
                accent={colors.primary} fieldStyle={{ backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, height: 48 }}
                options={officialLandmarks.map((lm) => ({
                  label: lm.name,
                  value: lm.id,
                  description: lm.routeTitle || undefined,
                }))}
                value={landmarkId || null}
                onValueChange={(val) => setLandmarkId(val)}
                placeholder="Choose a landmark"
                error={errors.landmarkId}
              />
            ) : (
              <View style={styles.fieldBlock}>
                <Text style={textStyles.label}>Landmark</Text>
                <Text style={textStyles.caption}>
                  No official landmarks exist yet. Import a route with landmarks first.
                </Text>
              </View>
            )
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
            <StatefulButton
              block
              size="lg"
              color={colors.primary}
              state={saveState}
              disabled={draftSaveState === 'loading'}
              loadingText="Saving..."
              successText={isCatalogEdit ? 'Changes published' : 'Achievement saved'}
              errorText="Try again"
              onPress={handleSave}
            >
              {isCatalogEdit ? 'Publish changes' : 'Create Achievement'}
            </StatefulButton>
          {submitError && (saveState === 'error' || draftSaveState === 'error') ? (
            <ErrorText message={submitError} />
          ) : null}
          {!isCatalogEdit && !isDraftMode ? (
            <StatefulButton
              block
              size="lg"
              variant="secondary"
              state={draftSaveState}
              disabled={saveState === 'loading'}
              loadingText="Saving draft..."
              successText="Draft saved"
              errorText="Try again"
              onPress={handleSaveDraft}
              surfaceStyle={{
                minHeight: 48,
                paddingHorizontal: spacing.lg,
                borderRadius: radii.md,
              }}
              textStyle={{
                fontSize: 15,
                fontWeight: fontWeights.semibold,
              }}
            >
              Save Draft
            </StatefulButton>
          ) : null}
          <Button
            variant="ghost"
            label="Cancel"
            disabled={saveState === 'loading' || draftSaveState === 'loading'}
            onPress={requestBack}
          />
        </View>
        </KitProvider>
      </Screen>

      <AppBottomSheet
        key={`cat-sheet-${categorySheetKey}`}
        open={categorySheetOpen}
        onClose={() => {
          if (!categorySheetOpenIntentRef.current) return;
          categorySheetOpenIntentRef.current = false;
          setCategorySheetOpen(false);
          setTriggerSheetOpen(false);
        }}
        title="Choose trigger category"
        scrollable
        showsScrollIndicator={false}
        showClose
      >
        <View style={styles.pickerList}>
          {TRIGGER_CATEGORIES.map((cat) => (
            <Pressable
              key={cat.value}
              accessibilityRole="button"
              accessibilityLabel={cat.label}
              onPress={() => {
                setTriggerSheetCategory(cat.value);
                setTriggerSheetOpen(true);
              }}
              style={({ pressed }) => [styles.pickerRow, pressed && styles.pressed]}
            >
              <View style={styles.pickerRowText}>
                <Text style={[styles.pickerRowLabel, { color: colors.text }]} numberOfLines={1}>
                  {cat.label}
                </Text>
                <Text style={textStyles.caption} numberOfLines={1}>
                  {getTriggersForCategory(cat.value).length} triggers
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      </AppBottomSheet>

      <AppBottomSheet
        open={Boolean(categorySheetOpen && triggerSheetOpen)}
        onClose={() => setTriggerSheetOpen(false)}
        title={activePickerCategoryLabel}
        scrollable
        showsScrollIndicator={false}
        showClose
      >
        <View style={styles.pickerList}>
          {pickerTriggerOptions.map((def) => {
            const isActive = triggerType === def.value;
            const label = def.value === TRIGGER_TYPES.REACH_LANDMARK && selectedLandmarkName
              ? `Reach ${selectedLandmarkName}`
              : def.label;
            return (
              <Pressable
                key={def.value}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={label}
                onPress={() => {
                  setTriggerCategory(def.category);
                  setTriggerType(def.value);
                  setTriggerAmount('');
                  if (def.value !== TRIGGER_TYPES.REACH_LANDMARK) {
                    setLandmarkId(initialLandmarkId || '');
                  }
                  setErrors((prev) => ({ ...prev, triggerType: undefined, triggerAmount: undefined, landmarkId: undefined }));
                  categorySheetOpenIntentRef.current = false;
                  setTriggerSheetOpen(false);
                  setCategorySheetOpen(false);
                }}
                style={({ pressed }) => [styles.pickerRow, isActive && styles.pickerRowActive, pressed && styles.pressed]}
              >
                <Ionicons name={TRIGGER_ICONS[def.value] || 'flash-outline'} size={18} color={isActive ? colors.primary : colors.textMuted} />
                <View style={styles.pickerRowText}>
                  <Text style={[styles.pickerRowLabel, { color: isActive ? colors.primary : colors.text }]} numberOfLines={1}>
                    {label}
                  </Text>
                  {def.description ? (
                    <Text style={textStyles.caption} numberOfLines={2}>{def.description}</Text>
                  ) : null}
                </View>
                {isActive ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </AppBottomSheet>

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
      padding: spacing.md,
      borderRadius: radii.md,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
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
      borderWidth: 2,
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
    triggerField: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      borderWidth: 1,
    },
    triggerFieldText: {
      flex: 1,
      fontSize: 15,
    },
    pickerList: {
      gap: 0,
      paddingBottom: spacing.md,
    },
    pickerRow: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
    },
    pickerRowActive: {
      backgroundColor: colors.surfaceInset,
    },
    pickerRowText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    pickerRowLabel: {
      fontSize: 15,
      fontWeight: fontWeights.medium,
    },
    pickerBackRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    pickerBackText: {
      fontSize: 14,
      fontWeight: fontWeights.semibold,
    },
    pickerDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
      marginBottom: spacing.xs,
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
    promptTextBlock: {
      color: colors.textMuted,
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


















