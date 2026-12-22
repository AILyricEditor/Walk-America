import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { buildSavedRoutePayload } from '../saved-routes/savedRouteMapping';
import { useSaveRoute } from '../saved-routes/useSavedRoutes';
import { formatDistanceMiles, formatDuration } from './routeFormatting';

const RIGHT_TYPES = new Set([2, 9, 10, 11, 18, 20, 23]);
const LEFT_TYPES = new Set([3, 14, 15, 16, 19, 21, 24]);
const ARRIVAL_TYPES = new Set([4, 5, 6]);
const ROUNDABOUT_TYPES = new Set([26, 27]);

function directionIcon(type) {
  if (ARRIVAL_TYPES.has(type)) {
    return 'flag';
  }
  if (ROUNDABOUT_TYPES.has(type)) {
    return 'repeat';
  }
  if (RIGHT_TYPES.has(type)) {
    return 'arrow-forward';
  }
  if (LEFT_TYPES.has(type)) {
    return 'arrow-back';
  }
  return 'arrow-up';
}

function directionDetails(direction) {
  return [
    direction.streetNames[0],
    formatDistanceMiles(direction.distanceMiles),
    formatDuration(direction.durationSeconds),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function RouteOverview({
  route,
  stops = [],
  onChangeLocations,
  onClearRoute,
  canSave = true,
}) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { buttons, colors, inputs, surfaces, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const saveMutation = useSaveRoute(user?.id);
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [saveMessage, setSaveMessage] = useState(null);
  const [localError, setLocalError] = useState(null);
  const directions = route.directions ?? [];

  const handleSave = async () => {
    setLocalError(null);
    setSaveMessage(null);

    if (!user) {
      setLocalError('Sign in to save routes.');
      return;
    }

    let payload;
    try {
      payload = buildSavedRoutePayload({ name: draftName, route, stops });
    } catch (error) {
      setLocalError(error.message);
      return;
    }

    try {
      const saved = await saveMutation.mutateAsync(payload);
      setSaveMessage(`Saved as “${saved.name}”.`);
      setSaveOpen(false);
      setDraftName('');
    } catch (error) {
      // The mutation error is rendered below.
    }
  };

  const saveError = localError ?? saveMutation.error?.message ?? null;

  return (
    <View style={[surfaces.card, styles.card]}>
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{formatDistanceMiles(route.distanceMiles)}</Text>
          <Text style={textStyles.caption}>Distance</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statValue}>{formatDuration(route.durationSeconds)}</Text>
          <Text style={textStyles.caption}>Walking time</Text>
        </View>
      </View>

      <View style={styles.places}>
        {stops.map((stop, index) => {
          const kind =
            index === 0 ? 'start' : index === stops.length - 1 ? 'end' : 'waypoint';
          const label =
            kind === 'start' ? 'Start' : kind === 'end' ? 'Destination' : `Stop ${index}`;

          return (
            <View key={`${stop.id ?? stop.name}-${index}`} style={styles.placeRow}>
              <View
                style={[
                  styles.placeDot,
                  kind === 'start'
                    ? styles.startDot
                    : kind === 'end'
                      ? styles.endDot
                      : styles.waypointDot,
                ]}
              />
              <Text style={styles.placeText} numberOfLines={1}>
                <Text style={styles.placeKind}>{label} · </Text>
                {stop.name}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.actions}>
        {canSave ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSaveOpen((open) => !open);
              setLocalError(null);
            }}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Ionicons name="bookmark-outline" size={16} color={colors.primary} />
            <Text style={styles.actionText}>Save route</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={onChangeLocations}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Ionicons name="create-outline" size={16} color={colors.primary} />
          <Text style={styles.actionText}>Change locations</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onClearRoute}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={16} color={colors.error} />
          <Text style={[styles.actionText, styles.clearText]}>Clear route</Text>
        </Pressable>
      </View>

      {saveOpen && canSave ? (
        <View style={styles.saveBlock}>
          <TextInput
            accessibilityLabel="Route name"
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Route name"
            placeholderTextColor={colors.textMuted}
            maxLength={120}
            style={inputs.base}
          />
          <View style={styles.saveActions}>
            <Pressable
              accessibilityRole="button"
              disabled={saveMutation.isPending}
              onPress={handleSave}
              style={({ pressed }) => [
                buttons.base,
                buttons.primary,
                saveMutation.isPending && buttons.disabled,
                pressed && styles.pressed,
              ]}
            >
              {saveMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.textInverse} />
              ) : (
                <Ionicons name="save-outline" size={18} color={colors.textInverse} />
              )}
              <Text style={buttons.label}>
                {saveMutation.isPending ? 'Saving…' : 'Save'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSaveOpen(false);
                setLocalError(null);
              }}
              style={styles.action}
            >
              <Text style={styles.mutedActionText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {saveError ? (
        <Text style={[textStyles.caption, styles.errorText]}>{saveError}</Text>
      ) : null}

      {saveMessage ? (
        <Text style={[textStyles.caption, styles.successText]}>{saveMessage}</Text>
      ) : null}

      <View style={styles.directions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: directionsOpen }}
          onPress={() => setDirectionsOpen((open) => !open)}
          style={styles.directionsHeader}
        >
          <View style={styles.directionsTitle}>
            <Ionicons name="walk-outline" size={18} color={colors.primary} />
            <Text style={textStyles.label}>Directions</Text>
            <Text style={textStyles.caption}>{directions.length} steps</Text>
          </View>
          <Ionicons
            name={directionsOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </Pressable>

        {directionsOpen ? (
          <ScrollView style={styles.directionsList} nestedScrollEnabled>
            {directions.map((direction) => (
              <View key={direction.id} style={styles.directionRow}>
                <View style={styles.directionIcon}>
                  <Ionicons
                    name={directionIcon(direction.type)}
                    size={16}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.directionText}>
                  <Text style={styles.instruction}>{direction.instruction}</Text>
                  <Text style={textStyles.caption}>{directionDetails(direction)}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    card: {
    gap: spacing.md,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
  },
  statValue: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: colors.divider,
  },
  places: {
    gap: spacing.xs,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  placeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  startDot: {
    backgroundColor: colors.primary,
  },
  waypointDot: {
    backgroundColor: colors.primaryHighlight,
  },
  endDot: {
    backgroundColor: colors.error,
  },
  placeText: {
    flex: 1,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  placeKind: {
    color: colors.textMuted,
    fontWeight: fontWeights.medium,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.8,
  },
  actionText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  mutedActionText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.textMuted,
  },
  clearText: {
    color: colors.error,
  },
  saveBlock: {
    gap: spacing.sm,
  },
  saveActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  errorText: {
    color: colors.error,
  },
  successText: {
    color: colors.success,
  },
  directions: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  directionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  directionsTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  directionsList: {
    maxHeight: 200,
    marginTop: spacing.sm,
  },
  directionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  directionIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceInset,
  },
  directionText: {
    flex: 1,
    gap: 2,
  },
  instruction: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.text,
  },
});
