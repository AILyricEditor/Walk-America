import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ProgressBar } from '../../components/ProgressBar';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { LocationSearchField } from './LocationSearchField';
import { buildSavedRoutePayload } from '../saved-routes/savedRouteMapping';
import { useSaveRoute } from '../saved-routes/useSavedRoutes';

function WaypointAction({
  icon,
  text,
  accessibilityLabel,
  onPress,
  disabled = false,
  tone = 'primary',
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const color = disabled
    ? colors.textMuted
    : tone === 'error'
      ? colors.error
      : colors.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[styles.waypointAction, disabled && styles.waypointActionDisabled]}
    >
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.waypointActionText, { color }]}>{text}</Text>
    </Pressable>
  );
}

/**
 * Start/end fields and intermediate stops.
 */
export function RoutePlannerFields({ planner }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const {
    startingLocation,
    destinationLocation,
    waypoints,
    routeMutation,
    handleStartChange,
    handleDestinationChange,
    handleWaypointChange,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleMoveWaypoint,
  } = planner;

  return (
    <>
      <LocationSearchField
        label="Start location"
        accessibilityLabel="Start location"
        placeholder="City, state, address, or landmark"
        value={startingLocation}
        onChange={handleStartChange}
        disabled={routeMutation.isPending}
      />

      {waypoints.map((waypoint, index) => (
        <View key={waypoint.id} style={styles.waypoint}>
          <LocationSearchField
            label={`Stop ${index + 1}`}
            accessibilityLabel={`Stop ${index + 1}`}
            placeholder="City, state, address, or landmark"
            value={waypoint.location}
            onChange={(location) => handleWaypointChange(waypoint.id, location)}
            disabled={routeMutation.isPending}
          />
          <View style={styles.waypointActions}>
            <WaypointAction
              icon="chevron-up"
              text="Up"
              accessibilityLabel={`Move stop ${index + 1} up`}
              onPress={() => handleMoveWaypoint(index, -1)}
              disabled={index === 0}
            />
            <WaypointAction
              icon="chevron-down"
              text="Down"
              accessibilityLabel={`Move stop ${index + 1} down`}
              onPress={() => handleMoveWaypoint(index, 1)}
              disabled={index === waypoints.length - 1}
            />
            <WaypointAction
              icon="close"
              text="Remove"
              accessibilityLabel={`Remove stop ${index + 1}`}
              onPress={() => handleRemoveWaypoint(waypoint.id)}
              tone="error"
            />
          </View>
        </View>
      ))}

      <LocationSearchField
        label="End location"
        accessibilityLabel="End location"
        placeholder="City, state, address, or landmark"
        value={destinationLocation}
        onChange={handleDestinationChange}
        disabled={routeMutation.isPending}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add stop"
        onPress={handleAddWaypoint}
        style={({ pressed }) => [styles.addStop, pressed && styles.pressed]}
      >
        <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
        <Text style={styles.addStopText}>Add stop</Text>
      </Pressable>
    </>
  );
}

/**
 * Route calculation feedback: validation status and errors. Progress is shown
 * in place of the Create Route button.
 */
export function RoutePlannerFeedback({ planner }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const { status, routeMutation } = planner;

  return (
    <>
      {status ? (
        <Text
          style={[
            textStyles.caption,
            status.type === 'error' ? styles.errorText : styles.infoText,
          ]}
        >
          {status.message}
        </Text>
      ) : null}

      {routeMutation.isError ? (
        <Text style={[textStyles.caption, styles.errorText]}>
          {routeMutation.error.message}
        </Text>
      ) : null}

      {!status && !routeMutation.isError ? (
        <Text style={textStyles.caption}>
          No route planned yet. Search for a place or tap the map to drop a start and end
          point.
        </Text>
      ) : null}
    </>
  );
}

export function RoutePlannerCreateButton({ planner }) {
  const { theme } = useTheme();
  const { buttons, colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const {
    startingLocation,
    destinationLocation,
    route,
    stops,
    routeMutation,
    handleCreateRoute,
    handleChangeLocations,
  } = planner;
  const { user } = useAuth();
  const saveMutation = useSaveRoute(user?.id);
  const [saveMessage, setSaveMessage] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const missingPoints = !startingLocation || !destinationLocation;

  if (routeMutation.isPending) {
    const progress = routeMutation.progress;
    const value =
      progress && progress.total > 0 ? progress.completed / progress.total : 0;

    return (
      <View style={styles.routingProgress}>
        <ProgressBar value={value} />
        <Text style={textStyles.caption}>
          {progress && progress.total > 1
            ? `Routing section ${Math.min(
                progress.completed + 1,
                progress.total,
              )} of ${progress.total}…`
            : 'Finding your walking route…'}
        </Text>
      </View>
    );
  }

  const handleSave = async () => {
    setSaveError(null);
    setSaveMessage(null);

    if (!user) {
      setSaveError('Sign in to save routes.');
      return;
    }

    const startName = startingLocation?.name?.trim();
    const endName = destinationLocation?.name?.trim();
    const name =
      startName && endName ? `${startName} to ${endName}` : 'My walking route';

    try {
      const payload = buildSavedRoutePayload({ name, route, stops });
      const saved = await saveMutation.mutateAsync(payload);
      setSaveMessage(`Saved as “${saved.name}”.`);
    } catch (error) {
      setSaveError(error.message);
    }
  };

  const handleDiscard = () => {
    setSaveError(null);
    setSaveMessage(null);
    handleChangeLocations();
  };

  if (routeMutation.isSuccess && route) {
    const isSaved = Boolean(saveMessage);

    return (
      <View style={styles.saveDiscard}>
        <View style={styles.saveDiscardRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Discard route"
            onPress={handleDiscard}
            style={({ pressed }) => [
              buttons.base,
              buttons.outline,
              styles.halfButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="close" size={18} color={colors.primary} />
            <Text style={buttons.outlineLabel}>Discard</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save route"
            accessibilityState={{ disabled: saveMutation.isPending || isSaved }}
            disabled={saveMutation.isPending || isSaved}
            onPress={handleSave}
            style={({ pressed }) => [
              buttons.base,
              buttons.primary,
              styles.halfButton,
              (saveMutation.isPending || isSaved) && buttons.disabled,
              pressed && styles.pressed,
            ]}
          >
            {saveMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.textInverse} />
            ) : (
              <Ionicons
                name={isSaved ? 'checkmark' : 'save-outline'}
                size={18}
                color={colors.textInverse}
              />
            )}
            <Text style={buttons.label}>
              {saveMutation.isPending ? 'Saving…' : isSaved ? 'Saved' : 'Save'}
            </Text>
          </Pressable>
        </View>

        {saveError ? (
          <Text style={[textStyles.caption, styles.errorText]}>{saveError}</Text>
        ) : null}
        {saveMessage ? (
          <Text style={[textStyles.caption, styles.successText]}>{saveMessage}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Create Route"
      accessibilityState={{ disabled: missingPoints }}
      disabled={missingPoints}
      onPress={handleCreateRoute}
      style={({ pressed }) => [
        buttons.base,
        missingPoints ? styles.createButtonInactive : buttons.primary,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons
        name="trail-sign-outline"
        size={18}
        color={missingPoints ? colors.textMuted : colors.textInverse}
      />
      <Text style={[buttons.label, missingPoints && styles.createLabelInactive]}>
        Create Route
      </Text>
    </Pressable>
  );
}

/**
 * Route planning controls shared by the Route Planner screen and the Map tab.
 * Expects the object returned by useRoutePlanner.
 */
export function RoutePlannerForm({ planner }) {
  const { theme } = useTheme();
  const { surfaces } = theme;
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[surfaces.card, styles.formCard]}>
      <RoutePlannerFields planner={planner} />
      <RoutePlannerCreateButton planner={planner} />
      <RoutePlannerFeedback planner={planner} />
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    formCard: {
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.8,
  },
  createButtonInactive: {
    backgroundColor: colors.surfaceInset,
  },
  createLabelInactive: {
    color: colors.textMuted,
  },
  routingProgress: {
    minHeight: 48,
    justifyContent: 'center',
    gap: spacing.xs,
  },
  saveDiscard: {
    gap: spacing.xs,
  },
  saveDiscardRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  halfButton: {
    flex: 1,
  },
  successText: {
    color: colors.success,
    fontWeight: fontWeights.medium,
  },
  waypoint: {
    gap: spacing.xs,
  },
  waypointActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
  },
  waypointAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  waypointActionDisabled: {
    opacity: 0.4,
  },
  waypointActionText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
  },
  addStop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  addStopText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  errorText: {
    color: colors.error,
    fontWeight: fontWeights.medium,
  },
  infoText: {
    color: colors.primary,
    fontWeight: fontWeights.medium,
  },
});
