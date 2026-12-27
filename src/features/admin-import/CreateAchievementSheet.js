import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';

import { AppBottomSheet, Button, Input } from '../../components';
import { Select } from '../../components/ui/select';
import { ErrorText } from '../../components/ErrorText';
import { StatefulButton } from '../../components/ui/stateful-button';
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
    secondary: colors.surfaceInset,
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
import { useResponsiveThemedStyles, useTheme } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { toast } from '../../components/ui/toast';
import { useAdminRouteDraft } from './AdminRouteDraftContext';
import { achievementAiPrompt, TRIGGER_TYPES } from './achievementValidation';

const TRIGGER_OPTIONS = [
  { value: TRIGGER_TYPES.TOTAL_DISTANCE, label: 'Total distance walked' },
  { value: TRIGGER_TYPES.REACH_LANDMARK, label: 'Reach a landmark' },
];

export function CreateAchievementSheet({ open, onClose, initialLandmarkId = null }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const { draft, addDraftAchievement } = useAdminRouteDraft();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageAsset, setImageAsset] = useState(null);
  const [imageError, setImageError] = useState(null);
  const [expReward, setExpReward] = useState('100');
  const [landmarkId, setLandmarkId] = useState(initialLandmarkId);
  const [submitError, setSubmitError] = useState(null);
  const [saveState, setSaveState] = useState('idle');
  const [aiOpen, setAiOpen] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const copiedTimerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setDescription('');
    setImageAsset(null);
    setImageError(null);
    setExpReward('100');
    setLandmarkId(initialLandmarkId || null);
    setSubmitError(null);
    setSaveState('idle');
    setAiOpen(false);
    setPromptCopied(false);
  }, [open, initialLandmarkId]);

  useEffect(() => () => {
    if (copiedTimerRef.current) {
      clearTimeout(copiedTimerRef.current);
    }
  }, []);

  const selectedLandmark = useMemo(
    () => draft.landmarks.find((lm) => lm.id === (landmarkId || initialLandmarkId)) || null,
    [draft.landmarks, landmarkId, initialLandmarkId]
  );

  const prompt = useMemo(() => achievementAiPrompt(name), [name]);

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

  const handlePickImage = async () => {
    setImageError(null);
    setSubmitError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setImageError('Photo access is needed to choose artwork.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) { setImageError('Could not read the selected image.'); return; }
      setImageAsset({ uri: asset.uri, base64: asset.base64 || null, mimeType: asset.mimeType || 'image/jpeg', width: asset.width, height: asset.height });
    } catch (e) {
      setImageError(e?.message || 'Could not open image picker.');
    }
  };

  const save = async () => {
    setSubmitError(null);
    if (saveState === 'loading') return;
    const validName = name.trim();
    const validDescription = description.trim();
    const validExp = Number(expReward);
    if (!validName) { setSubmitError('Name is required.'); return; }
    if (!validDescription) { setSubmitError('Description is required.'); return; }
    if (!Number.isInteger(validExp) || validExp < 0) { setSubmitError('EXP reward must be a whole number (0 or more).'); return; }
    const targetLandmarkId = landmarkId || initialLandmarkId;
    if (!targetLandmarkId) { setSubmitError('Choose a landmark for this achievement.'); return; }

    setSaveState('loading');
    try {
      addDraftAchievement({
        name: validName,
        description: validDescription,
        expReward: validExp,
        triggerType: TRIGGER_TYPES.REACH_LANDMARK,
        triggerAmount: null,
        landmarkId: targetLandmarkId,
        image: imageAsset ? { kind: 'local', asset: imageAsset, uri: imageAsset.uri } : null,
      });
      setSaveState('idle');
      toast.success('Achievement added to route');
      onClose?.();
    } catch (e) {
      setSubmitError(e?.message || 'Could not add achievement.');
      setSaveState('error');
    }
  };

  return (
    <AppBottomSheet
      open={open}
      onClose={onClose}
      title="Create achievement"
      scrollable
      showsScrollIndicator={false}
      showClose
    >
      <KitProvider scheme={theme.mode} radius={radii.md} colors={KIT_COLORS}>
        <View style={styles.content}>
        <View style={styles.artworkRow}>
          {imageAsset ? (
            <View style={styles.artworkPreviewWrap}>
              <Image source={{ uri: imageAsset.uri }} style={styles.artworkPreview} resizeMode="contain" />
              <View style={styles.imageButtons}>
                <Button size="xs" variant="secondary" label="Replace" icon="image-outline" onPress={handlePickImage} />
                <Button size="xs" variant="destructive" label="Remove" icon="trash-outline" onPress={() => setImageAsset(null)} />
              </View>
            </View>
          ) : (
            <View style={[styles.artworkPreview, styles.artworkPlaceholder, styles.artworkDrop]}>
              <Ionicons name="trophy-outline" size={36} color={colors.primary} />
              <Text style={[textStyles.subheading, { textAlign: 'center' }]}>Upload artwork</Text>
              <Button size="sm" variant="secondary" label="Choose image" icon="image-outline" onPress={handlePickImage} />
            </View>
          )}
          {imageError ? <View style={styles.errorRow}><Ionicons name="alert-circle" size={14} color={colors.error} /><Text style={[textStyles.caption, styles.errorText]}>{imageError}</Text></View> : null}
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
            <Text selectable style={[textStyles.body, styles.promptTextBlock]}>
              {prompt}
            </Text>
          ) : null}
        </View>

        <Input label="Name" value={name} onChangeText={(v) => { setName(v); setSubmitError(null); }} placeholder="Golden Gate Crossing" />
        <Input label="Description" value={description} onChangeText={(v) => { setDescription(v); setSubmitError(null); }} placeholder="What the walker accomplished" multiline numberOfLines={3} style={styles.multiline} />

        <View style={styles.fieldBlock}>
          <Text style={textStyles.label}>Trigger</Text>
          <View style={styles.lockedTrigger}>
            <Ionicons name="flag-outline" size={16} color={colors.primary} />
            <Text style={styles.lockedTriggerText} numberOfLines={2}>
              Reach "{selectedLandmark?.name?.trim() || 'a landmark'}"
            </Text>
          </View>
          {!initialLandmarkId ? (
            draft.landmarks.length ? (
              <Select
                label="Landmark"
                presentation="sheet"
                showClose
                labelStyle={textStyles.label}
                floatingLabel={false}
                surface={colors.surfaceInset}
                accent={colors.primary} fieldStyle={{ backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, height: 48 }}
                options={draft.landmarks.map((lm) => ({ label: lm.name || 'Untitled landmark', value: lm.id }))}
                value={(landmarkId || initialLandmarkId) || null}
                onValueChange={(val) => { setLandmarkId(val); setSubmitError(null); }}
                placeholder="Choose a landmark"
              />
            ) : (
              <View style={styles.errorRow}><Ionicons name="alert-circle" size={14} color={colors.error} /><Text style={[textStyles.caption, styles.errorText]}>No landmarks yet. Add one in the map editor first.</Text></View>
            )
          ) : null}
        </View>

        <Input
          label="EXP reward"
          value={expReward}
          onChangeText={(v) => { setExpReward(v.replace(/[^0-9]/g, '')); setSubmitError(null); }}
          placeholder="100"
          keyboardType="number-pad"
          left={<Ionicons name="flash-outline" size={18} color={colors.success || '#22C55E'} />}
        />

        {submitError ? <View style={styles.errorRow}><Ionicons name="alert-circle" size={14} color={colors.error} /><Text style={[textStyles.caption, styles.errorText]}>{submitError}</Text></View> : null}

          <StatefulButton
            block
            size="lg"
            color={colors.primary}
            state={saveState}
            disabled={saveState === 'loading'}
            loadingText="Saving..."
            onPress={save}
          >
            Add achievement
          </StatefulButton>
        </View>
      </KitProvider>
    </AppBottomSheet>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    content: { gap: spacing.md, paddingBottom: spacing.md },
    artworkRow: { alignItems: 'center', gap: spacing.sm },
    artworkPreviewWrap: { alignItems: 'center', gap: spacing.sm },
    artworkPreview: { width: 140, height: 140, borderRadius: radii.lg },
    artworkPlaceholder: { borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceInset },
    artworkDrop: { width: '100%', minHeight: 170, padding: spacing.lg, gap: spacing.sm },
    imageButtons: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.sm },
    aiBlock: { gap: spacing.sm },
    aiHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    aiHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, minWidth: 0 },
    aiHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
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
    aiBody: { gap: spacing.md },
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
    multiline: { minHeight: 88, textAlignVertical: 'top' },
    fieldBlock: { gap: spacing.sm },
    lockedTrigger: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.md, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primarySoft },
    lockedTriggerText: { flex: 1, fontSize: fontSizes.sm, fontWeight: fontWeights.semibold, color: colors.text },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceInset },
    chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    chipLabel: { fontSize: fontSizes.sm, fontWeight: fontWeights.semibold },
    errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
    errorIcon: {
      marginTop: 1,
    },
    errorText: { flex: 1, color: colors.error },
    expInputWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radii.md },
    expInput: { flex: 1, paddingVertical: spacing.sm, fontSize: fontSizes.md },
    pressed: { opacity: 0.84 },
  });

