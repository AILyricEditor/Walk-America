import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, LoadingState } from '../../components';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import {
  getPermissionDetails,
  isAvailable,
  openHealthConnectSettings,
  requestStepsPermission,
} from '../health/health';

const AVAILABILITY = {
  CHECKING: 'checking',
  READY: 'ready',
  UNAVAILABLE: 'unavailable',
};

function InstructionStep({ number, title, body, imageLabel }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.instructionStep}>
      <View style={styles.instructionHeader}>
        <View style={[styles.stepNumber, { backgroundColor: colors.surfaceInset, borderColor: colors.border }]}>
          <Text style={[styles.stepNumberText, { color: colors.primary }]}>{number}</Text>
        </View>
        <Text style={[styles.instructionTitle, { color: colors.text }]}>{title}</Text>
      </View>
      <Text style={[textStyles.caption, styles.instructionBody]}>{body}</Text>
      <View
        style={[
          styles.imagePlaceholder,
          { backgroundColor: colors.surfaceInset, borderColor: colors.border },
        ]}
      >
        <Ionicons name="image-outline" size={22} color={colors.textMuted} />
        <Text style={[styles.imagePlaceholderLabel, { color: colors.textMuted }]}>
          {imageLabel}
        </Text>
        <Text style={[styles.imagePlaceholderHint, { color: colors.textMuted }]}>
          Screenshot placeholder (replace in code)
        </Text>
      </View>
    </View>
  );
}

export function HealthConnectOnboardingStep() {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const { profile } = useAuth();
  const [availability, setAvailability] = useState({ status: AVAILABILITY.CHECKING, message: null });
  const [stepsGranted, setStepsGranted] = useState(false);
  const [checkingPermission, setCheckingPermission] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);

  const check = useCallback(async () => {
    setError(null);
    setCheckingPermission(true);
    try {
      const result = await isAvailable();
      if (!result.available) {
        setAvailability({ status: AVAILABILITY.UNAVAILABLE, message: result.message });
        setStepsGranted(false);
        return;
      }
      setAvailability({ status: AVAILABILITY.READY, message: null });
      const details = await getPermissionDetails();
      setStepsGranted(Boolean(details.stepsGranted));
    } catch (checkError) {
      setAvailability({
        status: AVAILABILITY.UNAVAILABLE,
        message: checkError.message ?? 'Unable to check Health Connect.',
      });
    } finally {
      setCheckingPermission(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const handleConnect = async () => {
    if (connecting) return;
    setConnecting(true);
    setError(null);
    try {
      const result = await requestStepsPermission();
      const details = await getPermissionDetails();
      const granted = Boolean(details.stepsGranted ?? result.granted);
      setStepsGranted(granted);
      if (!granted) {
        setError('Steps permission was not granted. You can try again, or connect later in Settings.');
      }
    } catch (connectError) {
      setError(connectError.message ?? 'Unable to request Health Connect permission.');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.text }]}>Connect Health Connect</Text>
      <Text style={[styles.body, { color: colors.textMuted }]}>
        Health Connect lets Walk Across America read walking activity from Samsung Health.
        Your steps are used to calculate walking progress and advance your routes.
      </Text>

      <Card style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
          <Text style={[textStyles.caption, styles.infoText]}>
            Only steps recorded after your account was created count toward progress.
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="time-outline" size={18} color={colors.primary} />
          <Text style={[textStyles.caption, styles.infoText]}>
            Historical access is optional. You can enable it later in Settings if you need
            to restore missing steps.
          </Text>
        </View>
      </Card>

      {availability.status === AVAILABILITY.CHECKING || checkingPermission ? (
        <LoadingState message="Checking Health Connect..." inline />
      ) : null}

      {availability.status === AVAILABILITY.UNAVAILABLE ? (
        <Card style={styles.noticeCard}>
          <View style={styles.infoRow}>
            <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
            <Text style={[textStyles.caption, styles.infoText]}>
              {availability.message ?? 'Health Connect is not available on this device.'}
              {' '}You can finish setup now and connect later from Settings.
            </Text>
          </View>
        </Card>
      ) : null}

      {availability.status === AVAILABILITY.READY ? (
        <View style={styles.connectBlock}>
          <View style={styles.statusRow}>
            <Text style={[textStyles.body, { color: colors.text }]}>Steps access</Text>
            <Badge
              label={stepsGranted ? 'Connected' : 'Not connected'}
              tone={stepsGranted ? 'success' : 'neutral'}
              dot
            />
          </View>

          <Button
            label={stepsGranted ? 'Steps connected' : connecting ? 'Connecting...' : 'Connect Steps'}
            icon={stepsGranted ? 'checkmark-circle-outline' : 'link-outline'}
            onPress={handleConnect}
            loading={connecting}
            disabled={stepsGranted}
            fullWidth
          />

          {!stepsGranted ? (
            <Button
              variant="secondary"
              label="Open Health Connect settings"
              icon="settings-outline"
              onPress={() => openHealthConnectSettings().catch(() => {})}
              fullWidth
            />
          ) : null}

          {error ? <Text style={[textStyles.caption, styles.errorText]}>{error}</Text> : null}
        </View>
      ) : null}

      <View style={styles.instructions}>
        <Text style={[styles.instructionsTitle, { color: colors.text }]}>
          Samsung Health setup
        </Text>
        <Text style={[textStyles.caption, { color: colors.textMuted }]}>
          If your steps come from Samsung Health or a Galaxy Watch, connect Samsung Health to
          Health Connect first. Menu names can vary by Samsung Health version.
        </Text>

        <InstructionStep
          number="1"
          title="Open Samsung Health"
          body="Open Samsung Health on your phone."
          imageLabel="Samsung Health home screen"
        />
        <InstructionStep
          number="2"
          title="Find Health Connect"
          body="Open Samsung Health settings and look for Health Connect (sometimes under Connected services or Data permissions)."
          imageLabel="Samsung Health settings showing Health Connect"
        />
        <InstructionStep
          number="3"
          title="Connect Health Connect"
          body="Follow Samsung Health's connection flow and allow Samsung Health to share activity data with Health Connect."
          imageLabel="Samsung Health Health Connect connection screen"
        />
        <InstructionStep
          number="4"
          title="Allow Steps access"
          body="Make sure Samsung Health is allowed to write or share Steps data in Health Connect."
          imageLabel="Health Connect permissions showing Samsung Health Steps access"
        />
        <InstructionStep
          number="5"
          title="Return to Walk Across America"
          body="Come back here and tap Connect Steps. If permission was already granted, this step will show as connected."
          imageLabel="Walk Across America Health Connect connection screen"
        />
      </View>
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    container: {
      gap: spacing.md,
    },
    title: {
      fontSize: fontSizes.xxl,
      lineHeight: 36,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.5,
    },
    body: {
      marginTop: -spacing.sm,
      fontSize: fontSizes.md,
      lineHeight: 22,
    },
    infoCard: {
      gap: spacing.sm,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    infoText: {
      flex: 1,
    },
    noticeCard: {
      gap: spacing.sm,
    },
    connectBlock: {
      gap: spacing.sm,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    errorText: {
      color: colors.error,
    },
    instructions: {
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    instructionsTitle: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.semibold,
    },
    instructionStep: {
      gap: spacing.xs,
    },
    instructionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    stepNumber: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepNumberText: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.bold,
    },
    instructionTitle: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      flex: 1,
    },
    instructionBody: {
      marginLeft: 36,
    },
    imagePlaceholder: {
      marginLeft: 36,
      minHeight: 140,
      borderRadius: radii.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      padding: spacing.md,
    },
    imagePlaceholderLabel: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
      textAlign: 'center',
    },
    imagePlaceholderHint: {
      fontSize: fontSizes.xs,
      textAlign: 'center',
    },
  });
