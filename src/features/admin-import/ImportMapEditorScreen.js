import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppBottomSheet, Button, Card, Input } from '../../components';
import { useSectionBack } from '../../hooks/useSectionBack';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { alpha } from '../../lib/kit';
import { AdminOnlyGate } from './AdminOnlyGate';
import {
  formatLandmarkPosition,
  useAdminRouteDraft,
} from './AdminRouteDraftContext';
import { MapCanvas } from '../map/MapCanvas';
import { triggerSummary } from './achievementValidation';
import { ExistingAchievementPicker } from './ExistingAchievementPicker';
import { CreateAchievementSheet } from './CreateAchievementSheet';
import { snapToRoute } from './routeDraftGeometry';

const START_MARKER_ID = '__draft_start';
const FINISH_MARKER_ID = '__draft_finish';

/**
 * Full-screen route editor (/import-map/map), built on the same MapCanvas
 * as the journey map. Tapping adds a landmark snapped to the route,
 * draggable pins reposition landmarks (also snapped), and every edit goes
 * straight into the shared draft — so going back loses nothing.
 */
function AchievementRow({ achievement, landmarkName, onRemove }) {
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
          <Ionicons name="trophy-outline" size={16} color={colors.primary} />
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
          iconColor={colors.error}
          onPress={() => onRemove(achievement.id)}
        />
      </View>
    </View>
  );
}

export function ImportMapEditorScreen() {
  const goBack = useSectionBack();
  const router = useRouter();
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const {
    draft,
    metrics,
    addLandmarkAt,
    updateLandmark,
    deleteLandmark,
    updateSuggestion,
    addExistingDraftAchievement,
    removeDraftAchievement,
  } = useAdminRouteDraft();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [createLandmarkId, setCreateLandmarkId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [helperVisible, setHelperVisible] = useState(true);
  // Bumped to force the renderer to snap start/finish pins back after a drag.
  const [, setMarkerEpoch] = useState(0);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const route = useMemo(() => {
    if (!draft.geometry) {
      return null;
    }
    return {
      geometry: draft.geometry,
      bounds: draft.bounds,
      stops: [],
    };
  }, [draft.geometry, draft.bounds]);

  const markers = useMemo(() => {
    if (!draft.coordinates.length) {
      return [];
    }
    const first = draft.coordinates[0];
    const last = draft.coordinates[draft.coordinates.length - 1];
    return [
      {
        id: START_MARKER_ID,
        kind: 'start',
        longitude: first[0],
        latitude: first[1],
      },
      ...draft.landmarks.map((landmark) => ({
        id: landmark.id,
        kind: 'waypoint',
        longitude: landmark.longitude,
        latitude: landmark.latitude,
      })),
      ...draft.suggestions
        .filter((suggestion) => {
          const near = (lng, lat, c) => {
            const dx = (lng - c[0]) * 111320 * Math.cos((lat * Math.PI) / 180);
            const dy = (lat - c[1]) * 110540;
            return Math.sqrt(dx * dx + dy * dy) <= 100;
          };
          return !near(suggestion.longitude, suggestion.latitude, first) && !near(suggestion.longitude, suggestion.latitude, last);
        })
        .map((suggestion) => ({
          id: suggestion.id,
          kind: 'waypoint',
          longitude: suggestion.longitude,
          latitude: suggestion.latitude,
        })),
      {
        id: FINISH_MARKER_ID,
        kind: 'end',
        longitude: last[0],
        latitude: last[1],
      },
    ];
  }, [draft.coordinates, draft.landmarks, draft.suggestions]);

  const selectedLandmark =
    draft.landmarks.find((landmark) => landmark.id === selectedId) ?? null;
  const selectedSuggestion =
    draft.suggestions.find((item) => item.id === selectedId) ?? null;

  const handleMapTap = ({ longitude, latitude }) => {
    if (!draft.geometry || draft.savedRouteId) {
      return;
    }
    const landmark = addLandmarkAt(longitude, latitude, '');
    if (landmark) {
      setSelectedId(landmark.id);
    }
  };

  const handleMarkerDragEnd = ({ id, longitude, latitude }) => {
    if (draft.savedRouteId) {
      setMarkerEpoch((epoch) => epoch + 1);
      return;
    }
    if (id === START_MARKER_ID || id === FINISH_MARKER_ID) {
      setMarkerEpoch((epoch) => epoch + 1);
      return;
    }

    if (draft.landmarks.some((landmark) => landmark.id === id)) {
      updateLandmark(id, { longitude, latitude });
      setSelectedId(id);
      return;
    }

    if (draft.suggestions.some((item) => item.id === id) && metrics) {
      const snapped = snapToRoute(metrics, longitude, latitude);
      if (snapped) {
        updateSuggestion(id, {
          longitude: snapped.longitude,
          latitude: snapped.latitude,
          distanceMeters: Math.round(snapped.distanceMeters),
          percent: snapped.percent,
        });
      }
      setSelectedId(id);
    }
  };

  const handleMarkerPress = ({ id }) => {
    if (draft.landmarks.some((landmark) => landmark.id === id) || draft.suggestions.some((item) => item.id === id)) {
      setSelectedId(id);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedLandmark) {
      deleteLandmark(selectedLandmark.id);
    }
    setSelectedId(null);
  };

  return (
    <AdminOnlyGate>
      <>
      <MapCanvas
        onBack={goBack}
        fitBounds={draft.bounds}
        showControls={Boolean(draft.geometry)}
        mapProps={{
          route,
          markers,
          selectedMarkerId: selectedLandmark?.id ?? null,
          onMapTap: draft.geometry ? handleMapTap : undefined,
          onMarkerDragEnd: draft.geometry ? handleMarkerDragEnd : undefined,
          onMarkerPress: draft.geometry ? handleMarkerPress : undefined,
        }}
      >
        <View style={styles.panelWrap} pointerEvents="box-none">
          {!draft.geometry ? (
            <Card variant="feature" style={styles.panel}>
              <Text style={textStyles.subheading}>No route imported yet</Text>
              <Text style={textStyles.bodyMuted}>
                Go back to the Import Map page and choose a KML file first.
              </Text>
              <Button
                variant="secondary"
                label="Back to Import Map"
                icon="arrow-back"
                onPress={() => router.replace('/import-map')}
              />
            </Card>
          ) : null}
        </View>
      </MapCanvas>

      <AppBottomSheet
        open={helperVisible && !selectedLandmark && Boolean(draft.geometry)}
        onClose={() => setHelperVisible(false)}
        title="Landmark editor"
      >
        <View style={styles.modeList}>
          <View style={styles.modeRow}>
            <Ionicons name="eye-outline" size={16} color={colors.primary} />
            <Text style={[textStyles.caption, styles.modeText]}>
              Viewing the whole route - pinch and pan to explore.
            </Text>
          </View>
          <View style={styles.modeRow}>
            <Ionicons name="pin-outline" size={16} color={colors.primary} />
            <Text style={[textStyles.caption, styles.modeText]}>
              Tap the route to add a landmark; it snaps to the line.
            </Text>
          </View>
          <View style={styles.modeRow}>
            <Ionicons name="create-outline" size={16} color={colors.primary} />
            <Text style={[textStyles.caption, styles.modeText]}>
              Select a pin to edit it, or drag it to reposition.
            </Text>
          </View>
        </View>
      </AppBottomSheet>

      <AppBottomSheet
        open={Boolean(selectedLandmark)}
        onClose={() => setSelectedId(null)}
        scrollable
        showClose
        header={
          selectedLandmark ? (
            <View style={styles.landmarkHeaderRow}>
              <View style={styles.pinBadge}>
                <Ionicons name="pin" size={18} color={colors.primary} />
              </View>
              <View style={styles.panelHeaderText}>
                <Text style={textStyles.subheading} numberOfLines={1}>
                  {selectedLandmark.name?.trim() ? selectedLandmark.name : 'Untitled landmark'}
                </Text>
                <Text style={textStyles.caption} numberOfLines={1}>
                  {formatLandmarkPosition(selectedLandmark)}
                </Text>
              </View>
              {draft.achievements.filter((a) => a.landmarkId === selectedLandmark.id).length ? (
                <View style={styles.achCountChip}>
                  <Ionicons name="trophy-outline" size={12} color={colors.primary} />
                  <Text style={styles.achCountLabel}>
                    {draft.achievements.filter((a) => a.landmarkId === selectedLandmark.id).length}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null
        }
      >
        {selectedLandmark ? (
          <View style={styles.sheetBlock}>
            <Input
              label="Name"
              placeholder="Landmark name"
              value={selectedLandmark.name}
              onChangeText={(name) =>
                updateLandmark(selectedLandmark.id, { name })
              }
              maxLength={120}
            />
            <Input
              label="Description"
              placeholder="What is here?"
              value={selectedLandmark.description}
              onChangeText={(description) =>
                updateLandmark(selectedLandmark.id, { description })
              }
              multiline
              numberOfLines={3}
              style={styles.multiline}
            />
            <Text style={textStyles.caption}>
              Drag the pin to reposition along the route - it snaps to the nearest point on the line.
            </Text>

            {draft.achievements.filter((a) => a.landmarkId === selectedLandmark.id).length ? (
              <View style={styles.sectionGroup}>
                <Text style={textStyles.label}>Achievements</Text>
                <View style={styles.groupList}>
                  {draft.achievements
                    .filter((a) => a.landmarkId === selectedLandmark.id)
                    .map((achievement, index) => (
                      <View key={achievement.id}>
                        {index > 0 ? <View style={styles.rowDivider} /> : null}
                        <AchievementRow
                          achievement={achievement}
                          landmarkName={selectedLandmark.name}
                          onRemove={removeDraftAchievement}
                        />
                      </View>
                    ))}
                </View>
              </View>
            ) : null}

            <View style={styles.actionsGroup}>
              {draft.achievements.filter((a) => a.landmarkId === selectedLandmark.id).length ? <View style={styles.rowDivider} /> : null}
              <View style={styles.landmarkMetaRow}>
                {!draft.savedRouteId ? (
                  <Button
                    size="xs"
                    variant="secondary"
                    label="Add achievement"
                    icon="trophy-outline"
                    onPress={() => setPickerOpen(true)}
                  />
                ) : <View />}
                <Button
                  size="xs"
                  variant="destructive"
                  label="Delete"
                  icon="trash-outline"
                  onPress={handleDeleteSelected}
                />
              </View>
            </View>
          </View>
        ) : null}
      </AppBottomSheet>

      <ExistingAchievementPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(achievement) => {
          addExistingDraftAchievement(achievement, selectedLandmark?.id ?? null);
          setPickerOpen(false);
        }}
        onCreate={() => {
          setPickerOpen(false);
          setCreateLandmarkId(selectedLandmark?.id ?? null);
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
      </>
    </AdminOnlyGate>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    panelWrap: {
      position: 'absolute',
      left: responsive.gutter,
      right: responsive.gutter,
      bottom: responsive.gutter,
    },
    panel: {
      gap: spacing.sm,
    },
    sectionGroup: {
      gap: spacing.xs,
    },
    groupList: {
      gap: 0,
    },
    rowDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
    },
    landmarkMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    actionsGroup: {
      gap: spacing.xs,
    },
    sheetBlock: {
      gap: spacing.md,
      paddingBottom: spacing.lg,
    },
    panelHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    panelHeaderText: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    closeButton: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeBar: {
      position: 'absolute',
      width: 12,
      height: 1.8,
      borderRadius: 1,
    },
    landmarkHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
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
    helperHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    helperTitle: {
      flex: 1,
      minWidth: 0,
    },
    pinBadge: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    modeList: {
      gap: spacing.xs,
    },
    modeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    modeText: {
      flex: 1,
      minWidth: 0,
    },
    closeLabel: {
      color: colors.primary,
    },
    multiline: {
      minHeight: 64,
      textAlignVertical: 'top',
    },
    panelActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    landmarkAchievements: {
      gap: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    achievementRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    achievementActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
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
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    chip: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceInset,
      maxWidth: '100%',
    },
    chipLabel: {
      color: colors.text,
      fontSize: 13,
    },
    pressed: {
      opacity: 0.8,
    },
  });
