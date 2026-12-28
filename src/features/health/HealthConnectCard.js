import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';

import { AnimatedNumber, Badge, Button, Card, LoadingState } from '../../components';
import {
  ExpandableCard,
  ExpandableCardContent,
  ExpandableCardTrigger,
} from '../../components/ExpandableCard';
import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import {
  getPermissionDetails,
  isAvailable,
  requestHistoryPermission,
  requestStepsPermission,
} from './health';
import { useDailySteps } from './useDailySteps';
import { toLocalDateString } from './validation';

const AVAILABILITY = {
  CHECKING: 'checking',
  READY: 'ready',
  UNAVAILABLE: 'unavailable',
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
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.messageRow}>
      <Ionicons name="alert-circle-outline" size={16} color={theme.colors.error} />
      <Text style={[textStyles.caption, styles.errorText]}>{children}</Text>
    </View>
  );
}

function StatusRow({ icon, color, children }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.permissionRow}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[textStyles.caption, styles.messageText]}>{children}</Text>
    </View>
  );
}

export function HealthConnectCard({ style }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const createdAt = profile?.created_at ?? null;
  const { simulateStepsEnabled } = useHealthSettings();
  const today = toLocalDateString();
  const [availability, setAvailability] = useState({
    status: AVAILABILITY.CHECKING,
    message: null,
  });
  const [permissions, setPermissions] = useState({
    checking: true,
    stepsGranted: false,
    historyGranted: false,
    historyAvailable: false,
  });
  const [error, setError] = useState(null);
  const [historyError, setHistoryError] = useState(null);
  const [historyMessage, setHistoryMessage] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [requestingHistory, setRequestingHistory] = useState(false);
  const wasStepsGrantedRef = useRef(false);

  const simulateSteps = simulateStepsEnabled;
  const isConnected = permissions.stepsGranted;

  const stepsQuery = useDailySteps(today, {
    enabled:
      simulateSteps ||
      (availability.status === AVAILABILITY.READY && isConnected),
    simulate: simulateSteps,
    createdAt,
  });

  const refreshHealthQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['health'] });
    queryClient.invalidateQueries({ queryKey: ['step-achievements'] });
  }, [queryClient]);

  const checkConnection = useCallback(async () => {
    setError(null);
    setHistoryError(null);
    setAvailability({ status: AVAILABILITY.CHECKING, message: null });
    setPermissions((current) => ({ ...current, checking: true }));

    try {
      const availabilityResult = await isAvailable();

      if (!availabilityResult.available) {
        setAvailability({
          status: AVAILABILITY.UNAVAILABLE,
          message: availabilityResult.message,
        });
        setPermissions({
          checking: false,
          stepsGranted: false,
          historyGranted: false,
          historyAvailable: false,
        });
        return;
      }

      setAvailability({ status: AVAILABILITY.READY, message: null });

      const details = await getPermissionDetails();
      const granted = Boolean(details.stepsGranted);
      setPermissions({
        checking: false,
        stepsGranted: granted,
        historyGranted: Boolean(details.historyGranted),
        historyAvailable: Boolean(details.historyAvailable),
      });

      const wasGranted = wasStepsGrantedRef.current;
      wasStepsGrantedRef.current = granted;
      if (granted && !wasGranted) {
        refreshHealthQueries();
      }
    } catch (checkError) {
      setAvailability({
        status: AVAILABILITY.UNAVAILABLE,
        message: checkError.message ?? 'Unable to check Health Connect.',
      });
      setPermissions((current) => ({ ...current, checking: false }));
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkConnection();
      }
    });

    return () => subscription.remove();
  }, [checkConnection]);

  const handleConnect = async () => {
    if (connecting) {
      return;
    }

    setConnecting(true);
    setError(null);

    try {
      const result = await requestStepsPermission();
      const details = await getPermissionDetails();
      setPermissions({
        checking: false,
        stepsGranted: Boolean(details.stepsGranted ?? result.granted),
        historyGranted: Boolean(details.historyGranted),
        historyAvailable: Boolean(details.historyAvailable),
      });

      if (!result.granted) {
        setError('Health Connect permission was not granted. Steps cannot be read without it.');
      } else {
        refreshHealthQueries();
      }
    } catch (connectError) {
      setError(connectError.message ?? 'Unable to request Health Connect permission.');
    } finally {
      setConnecting(false);
    }
  };

  const handleRestoreHistory = async () => {
    if (requestingHistory) {
      return;
    }

    setRequestingHistory(true);
    setHistoryError(null);
    setHistoryMessage(null);

    try {
      const result = await requestHistoryPermission();
      const details = await getPermissionDetails();
      setPermissions({
        checking: false,
        stepsGranted: Boolean(details.stepsGranted),
        historyGranted: Boolean(details.historyGranted ?? result.granted),
        historyAvailable: Boolean(details.historyAvailable),
      });

      if (result.granted) {
        setHistoryMessage(
          'Historical access granted. Accessible step history will be synchronized now.',
        );
        refreshHealthQueries();
      } else {
        setHistoryError(
          'Historical access was not granted. Normal step tracking will continue to work.',
        );
      }
    } catch (requestError) {
      setHistoryError(
        requestError.message ?? 'Unable to request historical access.',
      );
    } finally {
      setRequestingHistory(false);
    }
  };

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
        <LoadingState message="Checking Health Connect..." inline />
      ) : null}

      {availability.status === AVAILABILITY.UNAVAILABLE ? (
        <>
          <View style={styles.messageRow}>
            <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
            <Text style={[textStyles.bodyMuted, styles.messageText]}>
              {availability.message}
            </Text>
          </View>

        </>
      ) : null}

      {simulateSteps ? (
        <>
          <View style={styles.stepsRow}>
            <View style={styles.stepsBlock}>
              {stepsQuery.isLoading ? (
                <LoadingState message="Loading simulated steps..." inline />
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

          <StatusRow icon="flask-outline" color={colors.warning}>
            Showing simulated steps (Health Connect paused).
          </StatusRow>
        </>
      ) : null}

      {!simulateSteps && availability.status === AVAILABILITY.READY ? (
        <>
          {permissions.checking ? (
            <LoadingState message="Checking permissions..." inline />
          ) : null}

          {!permissions.checking && !isConnected ? (
            <>
              <Text style={textStyles.body}>
                Connect Health Connect to read your daily steps.
              </Text>
              <Button
                label={connecting ? 'Connecting...' : 'Connect Steps'}
                icon="link-outline"
                loading={connecting}
                onPress={handleConnect}
              />

            </>
          ) : null}

          {!permissions.checking && isConnected ? (
            <>
              <View style={styles.stepsRow}>
                <View style={styles.stepsBlock}>
                  {stepsQuery.isLoading ? (
                    <LoadingState message="Loading today's steps..." inline />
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

              <StatusRow icon="checkmark-circle" color={colors.success}>
                Steps permission granted.
              </StatusRow>

              {permissions.historyAvailable ? (
                <StatusRow
                  icon={permissions.historyGranted ? 'time-outline' : 'time-outline'}
                  color={permissions.historyGranted ? colors.success : colors.textMuted}
                >
                  {permissions.historyGranted
                    ? 'Historical access granted.'
                    : 'Historical access not enabled (optional).'}
                </StatusRow>
              ) : (
                <StatusRow icon="information-circle-outline" color={colors.textMuted}>
                  Historical access is not supported on this device.
                </StatusRow>
              )}

              {historyMessage ? (
                <Text style={textStyles.caption}>{historyMessage}</Text>
              ) : null}
              {historyError ? <ErrorMessage>{historyError}</ErrorMessage> : null}

              {lastRefresh ? (
                <Text style={textStyles.caption}>
                  Last refreshed at {lastRefresh}.
                </Text>
              ) : null}

              <Button
                variant="secondary"
                label={stepsQuery.isFetching ? 'Refreshing...' : 'Refresh steps'}
                icon="refresh"
                loading={stepsQuery.isFetching}
                onPress={() => {
                  checkConnection();
                  stepsQuery.refetch();
                }}
              />

              {permissions.historyAvailable && !permissions.historyGranted ? (
                <Button
                  variant="secondary"
                  label={requestingHistory ? 'Requesting access...' : 'Restore missing steps'}
                  icon="time-outline"
                  loading={requestingHistory}
                  onPress={handleRestoreHistory}
                />
              ) : null}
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
                  Using Samsung Health? Open Samsung Health, then Settings, then Health
                  Connect, and allow steps to sync. Galaxy Watch data reaches Health
                  Connect through Samsung Health. Historical access is optional and only
                  needed when you want to recover older missing steps; Android may show it
                  under Additional permissions.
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
