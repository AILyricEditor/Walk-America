import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  buttons,
  colors,
  fontSizes,
  fontWeights,
  radii,
  spacing,
  surfaces,
  textStyles,
} from '../../theme';
import { getPermissionStatus, isAvailable, requestStepsPermission } from './health';
import { useDailySteps } from './useDailySteps';
import { toLocalDateString } from './validation';

const AVAILABILITY = {
  CHECKING: 'checking',
  READY: 'ready',
  UNAVAILABLE: 'unavailable',
};

const PERMISSION = {
  CHECKING: 'checking',
  GRANTED: 'granted',
  DENIED: 'denied',
};

const TONES = {
  connected: {
    background: colors.primaryLight,
    dot: colors.success,
    text: colors.primaryDark,
  },
  pending: {
    background: colors.secondaryLight,
    dot: colors.secondary,
    text: colors.warning,
  },
  muted: {
    background: colors.surfaceMuted,
    dot: colors.textMuted,
    text: colors.textMuted,
  },
};

function formatNumber(value) {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatRefreshTime(timestamp) {
  if (!timestamp) {
    return null;
  }

  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function StatusPill({ label, tone }) {
  return (
    <View style={[styles.pill, { backgroundColor: tone.background }]}>
      <View style={[styles.pillDot, { backgroundColor: tone.dot }]} />
      <Text style={[styles.pillText, { color: tone.text }]}>{label}</Text>
    </View>
  );
}

function ErrorMessage({ children }) {
  return (
    <View style={styles.messageRow}>
      <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
      <Text style={[textStyles.caption, styles.errorText]}>{children}</Text>
    </View>
  );
}

export function HealthConnectCard() {
  const today = toLocalDateString();
  const [availability, setAvailability] = useState({
    status: AVAILABILITY.CHECKING,
    message: null,
  });
  const [permission, setPermission] = useState(PERMISSION.CHECKING);
  const [error, setError] = useState(null);
  const [connecting, setConnecting] = useState(false);

  const stepsQuery = useDailySteps(today, {
    enabled:
      availability.status === AVAILABILITY.READY && permission === PERMISSION.GRANTED,
  });

  const checkConnection = useCallback(async () => {
    setError(null);
    setAvailability({ status: AVAILABILITY.CHECKING, message: null });
    setPermission(PERMISSION.CHECKING);

    try {
      const availabilityResult = await isAvailable();

      if (!availabilityResult.available) {
        setAvailability({
          status: AVAILABILITY.UNAVAILABLE,
          message: availabilityResult.message,
        });
        return;
      }

      setAvailability({ status: AVAILABILITY.READY, message: null });

      const permissionResult = await getPermissionStatus();
      setPermission(permissionResult.granted ? PERMISSION.GRANTED : PERMISSION.DENIED);
    } catch (checkError) {
      setAvailability({
        status: AVAILABILITY.UNAVAILABLE,
        message: checkError.message ?? 'Unable to check Health Connect.',
      });
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  const handleConnect = async () => {
    if (connecting) {
      return;
    }

    setConnecting(true);
    setError(null);

    try {
      const result = await requestStepsPermission();
      setPermission(result.granted ? PERMISSION.GRANTED : PERMISSION.DENIED);

      if (!result.granted) {
        setError('Health Connect permission was not granted. Steps cannot be read without it.');
      }
    } catch (connectError) {
      setError(connectError.message ?? 'Unable to request Health Connect permission.');
    } finally {
      setConnecting(false);
    }
  };

  const isConnected = permission === PERMISSION.GRANTED;
  const lastRefresh = formatRefreshTime(stepsQuery.dataUpdatedAt);
  const steps = stepsQuery.data?.steps;

  let pill = { label: 'Checking', tone: TONES.muted };
  if (availability.status === AVAILABILITY.UNAVAILABLE) {
    pill = { label: 'Unavailable', tone: TONES.muted };
  } else if (isConnected) {
    pill = { label: 'Connected', tone: TONES.connected };
  } else if (permission === PERMISSION.DENIED) {
    pill = { label: 'Not connected', tone: TONES.pending };
  }

  return (
    <View style={[surfaces.card, styles.card]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.iconBadge}>
            <Ionicons name="heart-outline" size={18} color={colors.primary} />
          </View>
          <Text style={textStyles.subheading}>Health Connect</Text>
        </View>
        <StatusPill label={pill.label} tone={pill.tone} />
      </View>

      {availability.status === AVAILABILITY.CHECKING ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={textStyles.bodyMuted}>Checking Health Connect…</Text>
        </View>
      ) : null}

      {availability.status === AVAILABILITY.UNAVAILABLE ? (
        <View style={styles.messageRow}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
          <Text style={[textStyles.bodyMuted, styles.messageText]}>
            {availability.message}
          </Text>
        </View>
      ) : null}

      {availability.status === AVAILABILITY.READY ? (
        <>
          {permission === PERMISSION.CHECKING ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={textStyles.bodyMuted}>Checking step permission…</Text>
            </View>
          ) : null}

          {permission === PERMISSION.DENIED ? (
            <>
              <Text style={textStyles.body}>
                Connect Health Connect to read your daily steps.
              </Text>
              <View style={styles.permissionRow}>
                <Ionicons name="close-circle" size={16} color={colors.secondary} />
                <Text style={textStyles.caption}>READ_STEPS permission is not granted.</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={connecting}
                onPress={handleConnect}
                style={({ pressed }) => [
                  buttons.base,
                  buttons.primary,
                  connecting && buttons.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {connecting ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Ionicons name="link-outline" size={18} color={colors.textInverse} />
                )}
                <Text style={buttons.label}>
                  {connecting ? 'Connecting…' : 'Connect Health Connect'}
                </Text>
              </Pressable>
            </>
          ) : null}

          {isConnected ? (
            <>
              <View style={styles.stepsBlock}>
                {stepsQuery.isLoading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={textStyles.bodyMuted}>Loading today&apos;s steps…</Text>
                  </View>
                ) : null}

                {stepsQuery.isError ? (
                  <ErrorMessage>{stepsQuery.error.message}</ErrorMessage>
                ) : null}

                {stepsQuery.isSuccess && steps === null ? (
                  <Text style={textStyles.bodyMuted}>No steps recorded today yet.</Text>
                ) : null}

                {stepsQuery.isSuccess && typeof steps === 'number' ? (
                  <View>
                    <Text style={styles.stepsValue}>{formatNumber(steps)}</Text>
                    <Text style={textStyles.caption}>steps today</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.permissionRow}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={textStyles.caption}>READ_STEPS permission granted.</Text>
              </View>

              {lastRefresh ? (
                <Text style={textStyles.caption}>Last refreshed at {lastRefresh}.</Text>
              ) : null}

              <Pressable
                accessibilityRole="button"
                disabled={stepsQuery.isFetching}
                onPress={() => stepsQuery.refetch()}
                style={({ pressed }) => [
                  buttons.base,
                  buttons.outline,
                  stepsQuery.isFetching && buttons.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {stepsQuery.isFetching ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons name="refresh" size={18} color={colors.primary} />
                )}
                <Text style={buttons.outlineLabel}>
                  {stepsQuery.isFetching ? 'Refreshing…' : 'Refresh Steps'}
                </Text>
              </Pressable>
            </>
          ) : null}

          {error ? <ErrorMessage>{error}</ErrorMessage> : null}

          <View style={styles.guidance}>
            <Ionicons
              name="information-circle-outline"
              size={16}
              color={colors.textMuted}
            />
            <Text style={[textStyles.caption, styles.guidanceText]}>
              Using Samsung Health? Open Samsung Health → Settings → Health Connect and
              allow steps to sync. Galaxy Watch data reaches Health Connect through
              Samsung Health.
            </Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pillText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  messageText: {
    flex: 1,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  stepsBlock: {
    minHeight: 52,
    justifyContent: 'center',
  },
  stepsValue: {
    fontSize: fontSizes.display,
    fontWeight: fontWeights.bold,
    color: colors.text,
    lineHeight: 44,
  },
  pressed: {
    opacity: 0.85,
  },
  errorText: {
    flex: 1,
    color: colors.error,
  },
  guidance: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  guidanceText: {
    flex: 1,
  },
});
