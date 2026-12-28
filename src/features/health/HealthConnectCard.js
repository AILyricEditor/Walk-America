import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { AnimatedNumber, Badge, Button, Card, LoadingState } from '../../components';
import {
  ExpandableCard,
  ExpandableCardContent,
  ExpandableCardTrigger,
} from '../../components/ExpandableCard';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { getPermissionStatus, isAvailable, openHealthConnectSettings, requestStepsPermission } from './health';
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

function formatRefreshTime(timestamp) {
  if (!timestamp) {
    return null;
  }

  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function ErrorMessage({ children }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.messageRow}>
      <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
      <Text style={[textStyles.caption, styles.errorText]}>{children}</Text>
    </View>
  );
}

export function HealthConnectCard({ style }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const { simulateStepsEnabled } = useHealthSettings();
  const today = toLocalDateString();
  const [availability, setAvailability] = useState({
    status: AVAILABILITY.CHECKING,
    message: null,
  });
  const [permission, setPermission] = useState(PERMISSION.CHECKING);
  const [error, setError] = useState(null);
  const [connecting, setConnecting] = useState(false);

  // Simulation is an explicit source switch: while it is on, the card reads
  // the simulated seven-day history instead of Health Connect.
  const simulateSteps = simulateStepsEnabled;

  const stepsQuery = useDailySteps(today, {
    enabled:
      simulateSteps ||
      (availability.status === AVAILABILITY.READY && permission === PERMISSION.GRANTED),
    simulate: simulateSteps,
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

  let pill = null;
  if (simulateSteps) {
    pill = { label: 'Simulated', tone: 'warning' };
  } else if (isConnected) {
    pill = { label: 'Connected', tone: 'success' };
  }

  return (
    <Card style={[styles.card, style]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.iconBadge}>
            <Image
              source={require('../../../assets/health_connect_logo.png')}
              style={styles.iconBadgeImage}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
          <View style={styles.titleText}>
            <Text style={textStyles.subheading}>Health Connect</Text>
            <Text style={textStyles.caption}>Android activity data</Text>
          </View>
        </View>
        {pill && <Badge label={pill.label} tone={pill.tone} dot />}
      </View>

      {availability.status === AVAILABILITY.CHECKING ? (
        <LoadingState message="Checking Health Connect…" inline />
      ) : null}

      {availability.status === AVAILABILITY.UNAVAILABLE ? (
        <>
          <View style={styles.messageRow}>
            <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
            <Text style={[textStyles.bodyMuted, styles.messageText]}>
              {availability.message}
            </Text>
          </View>
          <Button
            variant="secondary"
            label="Open settings"
            icon="settings-outline"
            onPress={() => openHealthConnectSettings().catch((error) => { console.warn('openHealthConnectSettings failed', error); })}
          />
        </>
      ) : null}

      {simulateSteps ? (
        <>
          <View style={styles.stepsRow}>
            <View style={styles.stepsBlock}>
              {stepsQuery.isLoading ? (
                <LoadingState message="Loading simulated steps…" inline />
              ) : null}

              {stepsQuery.isError ? (
                <ErrorMessage>{stepsQuery.error.message}</ErrorMessage>
              ) : null}

              {stepsQuery.isSuccess && typeof steps === 'number' ? (
                <>
                  <AnimatedNumber
                    value={steps}
                    style={styles.stepsValue}
                    fromZeroOnMount
                  />
                  <Text style={textStyles.caption}>simulated steps today</Text>
                </>
              ) : null}
            </View>
          </View>

          <View style={styles.permissionRow}>
            <Ionicons name="flask-outline" size={16} color={colors.warning} />
            <Text style={[textStyles.caption, styles.messageText]}>
              Showing simulated steps (Health Connect paused).
            </Text>
          </View>
        </>
      ) : null}

      {!simulateSteps && availability.status === AVAILABILITY.READY ? (
        <>
          {permission === PERMISSION.CHECKING ? (
            <LoadingState message="Checking step permission…" inline />
          ) : null}

          {permission === PERMISSION.DENIED ? (
            <>
              <Text style={textStyles.body}>
                Connect Health Connect to read your daily steps.
              </Text>
              <Button
                label={connecting ? 'Connecting…' : 'Connect Health Connect'}
                icon="link-outline"
                loading={connecting}
                onPress={handleConnect}
              />
              <Button
                variant="secondary"
                label="Open Health Connect settings"
                icon="settings-outline"
                onPress={() => openHealthConnectSettings().catch(() => {})}
              />
            </>
          ) : null}

          {isConnected ? (
            <>
              <View style={styles.stepsRow}>
                <View style={styles.stepsBlock}>
                  {stepsQuery.isLoading ? (
                    <LoadingState message="Loading today's steps…" inline />
                  ) : null}

                  {stepsQuery.isError ? (
                    <ErrorMessage>{stepsQuery.error.message}</ErrorMessage>
                  ) : null}

                  {stepsQuery.isSuccess && steps === null ? (
                    <Text style={textStyles.bodyMuted}>
                      No steps recorded today yet.
                    </Text>
                  ) : null}

                  {stepsQuery.isSuccess && typeof steps === 'number' ? (
                    <>
                      <AnimatedNumber
                        value={steps}
                        style={styles.stepsValue}
                        fromZeroOnMount
                      />
                      <Text style={textStyles.caption}>steps today</Text>
                    </>
                  ) : null}
                </View>
              </View>

              <View style={styles.permissionRow}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={textStyles.caption}>
                  READ_STEPS permission granted.
                </Text>
              </View>

              {lastRefresh ? (
                <Text style={textStyles.caption}>
                  Last refreshed at {lastRefresh}.
                </Text>
              ) : null}

              <Button
                variant="secondary"
                label={stepsQuery.isFetching ? 'Refreshing…' : 'Refresh steps'}
                icon="refresh"
                loading={stepsQuery.isFetching}
                onPress={() => stepsQuery.refetch()}
              />
            </>
          ) : null}

          <ExpandableCard style={styles.guidance}>
            <ExpandableCardTrigger chevron={false} style={styles.guidanceToggleRow}>
              {({ open }) => (
                <View style={styles.helpTriggerContent}>
                  <Ionicons
                    name={open ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.textMuted}
                  />
                  <Text style={[textStyles.caption, styles.guidanceToggleLabel]}>
                    Need help?
                  </Text>
                </View>
              )}
            </ExpandableCardTrigger>
            <ExpandableCardContent style={styles.guidanceBody}>
              <View style={styles.guidanceRow}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color={colors.textMuted}
                />
                <Text style={[textStyles.caption, styles.guidanceText]}>
                  Using Samsung Health? Open Samsung Health → Settings → Health Connect
                  and allow steps to sync. Galaxy Watch data reaches Health Connect
                  through Samsung Health.
                </Text>
              </View>
            </ExpandableCardContent>
          </ExpandableCard>
        </>
      ) : null}
    </Card>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    card: {
      gap: spacing.md,
    },
    header: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 1,
    },
    titleText: {
      gap: 2,
      flexShrink: 1,
    },
    iconBadge: {
      width: 64,
      height: 64,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBadgeImage: {
      width: 48,
      height: 48,
    },
    stepsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
    },
    stepsBlock: {
      minHeight: 52,
      justifyContent: 'center',
      gap: 2,
    },
    stepsValue: {
      fontSize: responsive.font(fontSizes.display),
      fontWeight: fontWeights.bold,
      color: colors.text,
      lineHeight: responsive.font(44),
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
    errorText: {
      flex: 1,
      color: colors.error,
    },
    guidance: {
      backgroundColor: 'transparent',
      borderWidth: 0,
    },
    guidanceToggleRow: {
      minHeight: 0,
      paddingHorizontal: 0,
      paddingVertical: spacing.xs,
    },
    helpTriggerContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    guidanceToggleLabel: {
      color: colors.textMuted,
    },
    guidanceRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    guidanceBody: {
      paddingHorizontal: 0,
      paddingBottom: spacing.sm,
      paddingTop: spacing.xs,
    },
    guidanceText: {
      flex: 1,
    },
  });
