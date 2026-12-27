import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  Button,
  Card,
  Input,
  Screen,
} from '../../components';
import { ErrorText } from '../../components/ErrorText';
import { StatefulButton } from '../../components/ui/stateful-button';
import { useSectionBack } from '../../hooks/useSectionBack';
import { KitProvider } from '../../lib/kit';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { AdminOnlyGate } from './AdminOnlyGate';
import {
  formatLandmarkPosition,
  useAdminRouteDraft,
} from './AdminRouteDraftContext';
import { BASEMAP_OPTIONS, resolveEffectiveBasemapId } from '../map/mapConfig';
import { MapRenderer } from '../map/renderers/MapRenderer';
import { triggerSummary } from './achievementValidation';
import { ExistingAchievementPicker } from './ExistingAchievementPicker';
import { CreateAchievementSheet } from './CreateAchievementSheet';
import { toast } from '../../components/ui/toast';
import { createOfficialRoute } from './officialRoutesApi';
import { pickKmlFile } from './pickKmlFile';

function RoutePreview({ draft }) {
  const { theme } = useTheme();
  const styles = useResponsiveThemedStyles(createStyles);
  const router = useRouter();
  const [basemap, setBasemap] = useState(BASEMAP_OPTIONS[0].id);
  const effectiveBasemap = resolveEffectiveBasemapId(basemap, theme.mode);

  const route = useMemo(() => {
    if (!draft.geometry) {
      return null;
    }
    const landmarks = [...draft.landmarks].sort(
      (a, b) => a.distanceMeters - b.distanceMeters,
    );
    const first = draft.coordinates[0];
    const last = draft.coordinates[draft.coordinates.length - 1];
    return {
      geometry: draft.geometry,
      bounds: draft.bounds,
      stops: [
        { longitude: first[0], latitude: first[1] },
        ...landmarks.map((landmark) => ({
          longitude: landmark.longitude,
          latitude: landmark.latitude,
        })),
        { longitude: last[0], latitude: last[1] },
      ],
    };
  }, [draft.geometry, draft.bounds, draft.coordinates, draft.landmarks]);

  if (!route) {
    return (
      <View style={styles.preview}>
        <MapRenderer basemap={effectiveBasemap} />
      </View>
    );
  }

  return (
    <View style={styles.preview}>
      <MapRenderer basemap={effectiveBasemap} route={route} />
      <View style={styles.previewChrome}>
        <View style={styles.basemapRow}>
          {BASEMAP_OPTIONS.map((option) => {
            const isActive = basemap === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityLabel={`${option.label} map`}
                accessibilityState={{ selected: isActive }}
                onPress={() => setBasemap(option.id)}
                style={({ pressed }) => [
                  styles.basemapChip,
                  isActive && styles.basemapChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.basemapChipLabel,
                    { color: isActive ? theme.colors.primary : theme.colors.text },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open full-screen map editor"
          onPress={() => router.push('/import-map/map')}
          style={({ pressed }) => [
            styles.expandButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="expand" size={20} color={theme.colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

function AchievementRow({ achievement, landmarkName, onRemove, disabled }) {
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const imageUri = achievement.image?.uri ?? achievement.image?.url ?? null;
  const [thumbSize, setThumbSize] = useState(52);

  return (
    <View style={styles.achievementRow}>
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={[styles.achievementThumb, { width: thumbSize, height: thumbSize }]}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.achievementThumb, styles.achievementThumbPlaceholder, { width: thumbSize, height: thumbSize }]}>
          <Ionicons name="trophy-outline" size={18} color={colors.primary} />
        </View>
      )}
      <View
        style={styles.achievementRowText}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && h !== thumbSize) setThumbSize(h);
        }}
      >
        <Text style={textStyles.body} numberOfLines={1}>
          {achievement.name}
        </Text>
        <Text style={textStyles.caption} numberOfLines={1}>
          {triggerSummary(achievement, landmarkName)}
        </Text>
      </View>
      <View style={styles.achievementActions}>
        <View style={styles.expChip}>
          <Ionicons name="flash" size={10} color={colors.success || '#22C55E'} />
          <Text style={styles.expChipLabel}>{achievement.expReward ?? 0}</Text>
        </View>
        <Button
          size="sm"
          variant="ghost"
          icon="close"
          accessibilityLabel="Remove achievement"
          disabled={disabled}
          iconColor={colors.error}
          onPress={() => onRemove(achievement.id)}
        />
      </View>
    </View>
  );
}

function LandmarkCard({
  landmark,
  achievements = [],
  actionsDisabled = false,
  expanded = false,
  onToggle,
  onUpdate,
  onDelete,
  onCreateAchievement,
  onAddExistingAchievement,
  onRemoveAchievement,
}) {
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <Card variant="inset" style={styles.landmarkRowBlock}>
      <View style={styles.landmarkSummaryRow}>
        <View style={styles.pinBadge}>
          <Ionicons name="pin" size={16} color={colors.primary} />
        </View>
        <View style={styles.landmarkSummaryText}>
          <Text style={textStyles.body} numberOfLines={1}>
            {landmark.name?.trim() ? landmark.name : 'Untitled landmark'}
          </Text>
          <Text style={textStyles.caption} numberOfLines={1}>
            {formatLandmarkPosition(landmark)}
          </Text>
        </View>
        {achievements.length ? (
          <View style={styles.achCountChip}>
            <Ionicons name="trophy-outline" size={12} color={colors.primary} />
            <Text style={styles.achCountLabel}>{achievements.length}</Text>
          </View>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          icon={expanded ? 'chevron-up-outline' : 'create-outline'}
          accessibilityLabel={
            expanded
              ? `Close ${landmark.name || 'landmark'} editor`
              : `Edit ${landmark.name || 'landmark'}`
          }
          onPress={onToggle}
        />
      </View>
      {expanded ? (
        <>
      <Input
        label="Name"
        placeholder="Landmark name"
        value={landmark.name}
        onChangeText={(name) => onUpdate(landmark.id, { name })}
        maxLength={120}
      />
      <Input
        label="Description"
        placeholder="What is here?"
        value={landmark.description}
        onChangeText={(description) => onUpdate(landmark.id, { description })}
        multiline
        numberOfLines={3}
        style={styles.multiline}
      />
      {achievements.length ? (
        <View style={styles.sectionGroup}>
          <Text style={textStyles.label}>Achievements</Text>
          <View style={[styles.groupList, styles.landmarkAchievementList]}>
            {achievements.map((achievement, index) => (
              <View key={achievement.id}>
                {index > 0 ? <View style={styles.rowDivider} /> : null}
                <AchievementRow
                  achievement={achievement}
                  landmarkName={landmark.name}
                  disabled={actionsDisabled}
                  onRemove={onRemoveAchievement}
                />
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <View style={styles.landmarkActionsGroup}>
        {achievements.length ? <View style={[styles.rowDivider, { marginTop: 0 }]} /> : null}
        <View style={styles.landmarkMetaRow}>
        {!actionsDisabled ? (
          <Button
            size="xs"
            variant="secondary"
            label="Add achievement"
            icon="trophy-outline"
            onPress={() => onAddExistingAchievement(landmark)}
          />
        ) : <View />}
        <Button
          size="xs"
          variant="destructive"
          label="Delete"
          icon="trash-outline"
          onPress={() => onDelete(landmark.id)}
        />
      </View>
      </View>
        </>
      ) : null}
    </Card>
  );
}

function SuggestionCard({
  suggestion,
  onAccept,
  onIgnore,
  onReview,
}) {
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.suggestionRow}>
      <View style={styles.suggestionText}>
        <Text style={textStyles.body} numberOfLines={1}>
          {suggestion.name?.trim() ? suggestion.name : 'Untitled point'}
        </Text>
        <Text style={textStyles.caption} numberOfLines={1}>
          {formatLandmarkPosition(suggestion)}
        </Text>
      </View>
      <View style={styles.suggestionRowActions}>
        <View style={styles.suggestionDecisionActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Accept suggestion"
            onPress={() => onAccept(suggestion.id)}
            hitSlop={6}
            style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}
          >
            <Ionicons name="checkmark" size={20} color={colors.primary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ignore suggestion"
            onPress={() => onIgnore(suggestion.id)}
            hitSlop={6}
            style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={20} color={colors.error} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function ImportMapScreen() {
  const goBack = useSectionBack();
  const router = useRouter();
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const {
    draft,
    importKmlText,
    setImportError,
    setTitle,
    setDescription,
    updateLandmark,
    deleteLandmark,
    acceptSuggestion,
    ignoreSuggestion,
    addExistingDraftAchievement,
    removeDraftAchievement,
    markSaved,
    resetDraft,
  } = useAdminRouteDraft();
  const [pickerLandmarkId, setPickerLandmarkId] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [createLandmarkId, setCreateLandmarkId] = useState(null);

  const [picking, setPicking] = useState(false);
  const [expandedLandmarkId, setExpandedLandmarkId] = useState(null);
  const [submitState, setSubmitState] = useState('idle');
  const [submitError, setSubmitError] = useState(null);
  const submittingRef = useRef(false);

  const title = draft.title.trim();
  const isSaved = Boolean(draft.savedRouteId);
  const canSubmit = Boolean(
    draft.geometry && title && !isSaved && submitState !== 'loading',
  );
  const routeMiles = draft.lengthMeters / 1609.344;

  const handlePickKml = async () => {
    if (picking) {
      return;
    }
    setPicking(true);
    try {
      const picked = await pickKmlFile();
      if (picked) {
        setSubmitState('idle');
        setSubmitError(null);
        importKmlText(picked.text, picked.name);
      }
    } catch (error) {
      setImportError(error.message);
    } finally {
      setPicking(false);
    }
  };

  const handleSubmit = async () => {
    if (!canSubmit || submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setSubmitState('loading');
    setSubmitError(null);
    try {
      const routeId = await createOfficialRoute({
        title,
        description: draft.description.trim(),
        draft,
      });
      markSaved(routeId);
      toast.success('Route published');
      resetDraft();
      router.replace('/profile');
    } catch (error) {
      // The whole draft is preserved; the administrator can retry.
      setSubmitError(error.message);
      setSubmitState('error');
    } finally {
      submittingRef.current = false;
    }
  };

  const handleReset = () => {
    resetDraft();
    setSubmitState('idle');
    setSubmitError(null);
  };

  return (
    <AdminOnlyGate>
      <Screen
        scrollable
        contentContainerStyle={styles.screen}
        header={<AppHeader onBack={goBack} />}
      >
        <Card style={styles.mainCard}>
          <View style={[styles.uploadSurface, draft.geometry && styles.uploadSurfaceCompact]}>
            {draft.geometry ? (
              <View style={styles.fileSummary}>
                <View style={styles.fileBadge}>
                  <Ionicons name="document-text-outline" size={20} color={colors.primary} />
                </View>
                <View style={styles.fileSummaryText}>
                  <Text style={textStyles.body} numberOfLines={1}>
                    {draft.fileName}
                  </Text>
                  <Text style={textStyles.caption} numberOfLines={1}>
                    {routeMiles.toFixed(1)} mi · {draft.landmarks.length + draft.suggestions.length}{' '}
                    {draft.landmarks.length + draft.suggestions.length === 1 ? 'landmark' : 'landmarks'}
                  </Text>
                </View>
                <Button
                  size="sm"
                  variant="ghost"
                  label="Replace"
                  icon="refresh"
                  loading={picking}
                  onPress={handlePickKml}
                />
              </View>
            ) : (
              <View style={styles.uploadEmpty}>
                <View style={styles.uploadIconCircle}>
                  <Ionicons name="map-outline" size={26} color={colors.primary} />
                </View>
                <Text style={textStyles.subheading}>Import KML file</Text>
                <Text style={[textStyles.bodyMuted, styles.centeredText]}>
                  Export a layer from Google My Maps as KML — the route line
                  and any points — then choose it here.
                </Text>
                <KitProvider scheme={theme.mode}>
                  <View style={styles.centeredAction}>
                    <StatefulButton
                      color={colors.primary}
                      state={picking ? 'loading' : 'idle'}
                      loadingText="Choosing files"
                      onPress={handlePickKml}
                    >
                      Choose KML file
                    </StatefulButton>
                  </View>
                </KitProvider>
              </View>
            )}
            {draft.importError ? (
              <ErrorText message={draft.importError} />
            ) : null}
            {draft.importWarnings.map((warning) => (
              <Text key={warning} style={[textStyles.caption, styles.warningText]}>
                {warning}
              </Text>
            ))}
          </View>

          <Input
            label="Route name"
            placeholder="e.g. Coast to Coast Trail"
            value={draft.title}
            onChangeText={setTitle}
            maxLength={120}
            editable={!isSaved}
          />
          <Input
            label="Description"
            placeholder="Tell walkers what this route is like…"
            value={draft.description}
            onChangeText={setDescription}
            multiline
            numberOfLines={5}
            style={styles.multiline}
            editable={!isSaved}
          />
          {draft.geometry ? (
            <View style={styles.statsBlock}>
              <View style={styles.sectionDivider} />
              <View style={styles.statRow}>
                <View style={styles.statCell}>
                  <Text style={[textStyles.subheading, styles.statValue]}>
                    {routeMiles.toFixed(1)} mi
                  </Text>
                  <Text style={textStyles.caption}>Route distance</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={[textStyles.subheading, styles.statValue]}>
                    {draft.landmarks.length}
                  </Text>
                  <Text style={textStyles.caption}>Landmarks</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={[textStyles.subheading, styles.statValue]}>
                    {draft.achievements.length}
                  </Text>
                  <Text style={textStyles.caption}>Achievements</Text>
                </View>
              </View>
            </View>
          ) : null}

          {draft.geometry ? (
            <>
              <RoutePreview draft={draft} />
              <View style={styles.mapEditorAction}>
                <Button
                  variant="secondary"
                  label="Open Map Editor"
                  icon="expand-outline"
                  fullWidth
                  onPress={() => router.push('/import-map/map')}
                />
              </View>
            </>
          ) : null}

          <View style={[styles.sectionGroup, styles.landmarkSection]}>
            <Text style={textStyles.label}>Landmarks</Text>
            {draft.landmarks.length ? (
              <>
                <View style={styles.landmarkList}>
                  {draft.landmarks.map((landmark) => (
                    <LandmarkCard
                      key={landmark.id}
                      landmark={landmark}
                      achievements={draft.achievements.filter(
                        (achievement) => achievement.landmarkId === landmark.id,
                      )}
                      actionsDisabled={isSaved}
                      expanded={expandedLandmarkId === landmark.id}
                      onToggle={() =>
                        setExpandedLandmarkId((current) =>
                          current === landmark.id ? null : landmark.id
                        )
                      }
                      onUpdate={updateLandmark}
                      onDelete={deleteLandmark}
                      onCreateAchievement={(target) =>
                        router.push({
                          pathname: '/create-achievement',
                          params: { source: 'draft', landmarkId: target.id },
                        })
                      }
                      onAddExistingAchievement={(target) => {
                        setPickerLandmarkId(target.id);
                        setPickerOpen(true);
                      }}
                      onRemoveAchievement={removeDraftAchievement}
                    />
                  ))}
                </View>
                {draft.geometry ? (
                  <View style={styles.addRow}>
                    <Button
                      size="xs"
                      variant="secondary"
                      label="Add landmark"
                      icon="pin-outline"
                      onPress={() => router.push('/import-map/map')}
                    />
                  </View>
                ) : null}
              </>
            ) : (
              <View style={styles.emptyRow}>
                <Text style={[textStyles.caption, styles.emptyRowText]}>
                  {draft.geometry ? 'No landmarks added yet.' : 'No landmarks added yet. Import a file first.'}
                </Text>
                {draft.geometry ? (
                  <Button
                    size="xs"
                    variant="secondary"
                    label="Add landmark"
                    icon="pin-outline"
                    onPress={() => router.push('/import-map/map')}
                  />
                ) : null}
              </View>
            )}
          </View>
          {draft.suggestions.length ? (
            <View style={styles.suggestionBlock}>
              <Text style={textStyles.label}>Suggested from KML</Text>
              <View style={styles.groupList}>
                {draft.suggestions.map((suggestion, index) => (
                  <View key={suggestion.id}>
                    {index > 0 ? <View style={styles.rowDivider} /> : null}
                    <SuggestionCard
                      suggestion={suggestion}
                      onAccept={acceptSuggestion}
                      onIgnore={ignoreSuggestion}
                      onReview={() => router.push('/import-map/map')}
                    />
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {draft.geometry && draft.suggestions.length ? <View style={styles.sectionDivider} /> : null}

          <View style={[styles.sectionGroup, styles.achievementSection]}>
            <Text style={textStyles.label}>Achievements</Text>
            {draft.achievements.length ? (
              <>
                <View style={styles.groupList}>
                  {draft.achievements.map((achievement, index) => {
                    const linkedLandmark = draft.landmarks.find(
                      (landmark) => landmark.id === achievement.landmarkId,
                    );
                    return (
                      <View key={achievement.id}>
                        {index > 0 ? <View style={styles.rowDivider} /> : null}
                        <AchievementRow
                          achievement={achievement}
                          landmarkName={linkedLandmark?.name}
                          disabled={isSaved}
                          onRemove={removeDraftAchievement}
                        />
                      </View>
                    );
                  })}
                </View>

              </>
            ) : (
              <View style={styles.emptyRow}>
                <Text style={[textStyles.caption, styles.emptyRowText]}>
                  {draft.geometry ? 'No achievements added yet.' : 'No achievements added yet. Import a file first.'}
                </Text>
              </View>
            )}
          </View>

        </Card>

        <View style={styles.publishBlock}>
          <KitProvider scheme={theme.mode}>
            <StatefulButton
              block
              size="lg"
              color={colors.primary}
              state={submitState}
              disabled={!canSubmit && submitState !== 'success'}
              loadingText="Saving..."
              successText="Route added"
              errorText="Try again"
              onPress={isSaved ? undefined : handleSubmit}
            >
              Publish Route
            </StatefulButton>
          </KitProvider>
          {submitState === 'error' && submitError ? (
            <ErrorText message={`${submitError} Your draft has been kept - fix the problem and try again.`} />
          ) : null}

        </View>

        <ExistingAchievementPicker
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={(achievement) => {
            addExistingDraftAchievement(achievement, pickerLandmarkId);
            setPickerOpen(false);
            toast.success('Achievement added');
          }}
          onCreate={() => {
            setPickerOpen(false);
            setCreateLandmarkId(pickerLandmarkId || null);
            setCreateSheetOpen(true);
          }}
        />

        <CreateAchievementSheet
          open={createSheetOpen}
          initialLandmarkId={createLandmarkId}
          onClose={() => {
            setCreateSheetOpen(false);
            setCreateLandmarkId(null);
          }}
        />
      </Screen>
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
    headerBlock: {
      gap: 4,
      marginTop: spacing.md,
    },
    section: {
      gap: spacing.md,
    },
    cardBlock: {
      gap: spacing.md,
    },
    preview: {
      height: 200,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      backgroundColor: colors.surfaceInset,
    },
    previewEmpty: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    uploadSurface: {
      gap: spacing.md,
      padding: spacing.lg,
      minHeight: 170,
      justifyContent: 'center',
      borderRadius: radii.lg,
      borderWidth: 2,
      borderColor: colors.border,
      borderStyle: 'dashed',
      backgroundColor: colors.surfaceInset,
    },
    uploadSurfaceCompact: {
      minHeight: 0,
      paddingVertical: spacing.md,
    },
    uploadEmpty: {
      alignItems: 'center',
      gap: spacing.sm,
    },
    centeredAction: {
      alignSelf: 'center',
    },
    uploadIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: spacing.xs,
    },
    centeredText: {
      textAlign: 'center',
    },
    fileSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    fileBadge: {
      width: 44,
      height: 44,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    fileSummaryText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    statRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    statsBlock: {
      gap: spacing.md,
    },
    emptyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    emptyRowText: {
      flex: 1,
      minWidth: 0,
    },
    addRow: {
      flexDirection: 'row',
      justifyContent: 'flex-start',
      marginTop: spacing.sm,
    },
    statCell: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
    },
    statValue: {
      color: colors.primary,
    },
    statDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: 'stretch',
      backgroundColor: colors.divider,
    },
    groupCard: {
      gap: 0,
      paddingVertical: spacing.xs,
    },
    rowDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
      marginVertical: spacing.sm,
    },
    saveCard: {
      gap: spacing.md,
    },
    mainCard: {
      gap: spacing.md,
    },
    sectionDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
    },
    publishBlock: {
      gap: spacing.md,
      marginTop: -spacing.sm,
    },
    publishDivider: {
      marginTop: 0,
    },
    groupList: {
      gap: 0,
    },
    landmarkList: {
      gap: spacing.sm,
    },
    previewChrome: {
      position: 'absolute',
      top: spacing.sm,
      left: spacing.sm,
      right: spacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    basemapRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      backgroundColor: colors.surface,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 3,
    },
    basemapChip: {
      minHeight: 32,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
      borderRadius: radii.sm,
    },
    basemapChipActive: {
      backgroundColor: colors.surfaceInset,
    },
    basemapChipLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
    },
    expandButton: {
      width: responsive.touchTarget,
      height: responsive.touchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    pressed: {
      opacity: 0.8,
    },
    multiline: {
      minHeight: 72,
      textAlignVertical: 'top',
    },
    landmarkCard: {
      gap: spacing.md,
    },
    landmarkRowBlock: {
      gap: spacing.md,
      paddingVertical: spacing.sm,
    },
    landmarkSummaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    pinBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    landmarkSummaryText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    achCountChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: spacing.xs,
      paddingVertical: 3,
      borderRadius: radii.sm,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    achCountLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
      color: colors.primary,
    },
    landmarkActionsGroup: {
      gap: spacing.xs,
    },
    landmarkMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    landmarkMetaText: {
      flex: 1,
      minWidth: 0,
    },
    suggestionActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    suggestionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    suggestionText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    suggestionRowActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      flexShrink: 0,
    },
    suggestionDecisionActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 0,
    },
    iconAction: {
      padding: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    achievementActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 0,
    },
    suggestionBlock: {
      gap: spacing.xs,
    },
    sectionGroup: {
      gap: spacing.xs,
    },
    landmarkSection: {
      marginTop: spacing.md,
    },
    achievementSection: {
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    mapEditorAction: {
      gap: spacing.xs,
    },
    landmarkAchievements: {
      gap: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    landmarkAchievementList: {
      marginBottom: 0,
    },
    achievementRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    achievementRowText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    achievementThumb: {
      borderRadius: radii.sm,
      overflow: 'hidden',
    },
    achievementThumbPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    expChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: radii.pill,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    expChipLabel: {
      fontSize: 10,
      fontWeight: fontWeights.semibold,
      color: colors.success || '#22C55E',
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    errorText: { flex: 1,
      color: colors.error,
    },
    warningText: {
      color: colors.warning,
    },
    successText: {
      color: colors.success,
    },
  });
