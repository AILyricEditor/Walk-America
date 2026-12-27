import { useQueryClient } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Input } from '../../components';
import { StatefulButton } from '../../components/ui/stateful-button';
import { formatDate } from '../../lib/dateFormat';
import { KitProvider } from '../../lib/kit';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import {
  addSimulatedSteps,
  getSimulatedWeek,
  getSimulationVersion,
  subscribeSimulatedSteps,
} from './simulatedSteps';
import { parseDateString, toLocalDateString } from './validation';
import { formatStepCount } from './walkingStats';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDayLabel(date) {
  const parsed = parseDateString(date);

  if (!parsed) {
    return date;
  }

  return WEEKDAYS[parsed.getDay()];
}

function formatDayNumber(date) {
  const parsed = parseDateString(date);

  if (!parsed) {
    return '';
  }

  return formatDate(parsed, { year: false }) ?? '';
}

function compactSteps(steps) {
  if (!Number.isFinite(Number(steps))) {
    return '--';
  }

  const value = Number(steps);

  return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
}

/**
 * Seven-day simulation summary plus incremental manual step entry. Every
 * submission goes through `addSimulatedSteps`, which feeds the same range
 * reads and journey-progress calculations as Health Connect activity.
 */
export function SimulatedStepsControls() {
  const { mode, theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const queryClient = useQueryClient();
  const { stepOverlayVisible, setStepOverlayVisible } = useHealthSettings();
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  // Re-render when manual steps are added, so the week summary stays current.
  useSyncExternalStore(
    subscribeSimulatedSteps,
    getSimulationVersion,
    getSimulationVersion,
  );
  const today = toLocalDateString();
  // Recomputed on every render; the store subscription above is what triggers
  // a render when manual steps change.
  const week = getSimulatedWeek(today);
  const todayTotal = week[0]?.steps ?? 0;

  const submitSteps = async () => {
    const trimmed = value.trim();
    const amount = Number(trimmed);

    if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(amount) || amount <= 0) {
      setError('Enter a positive whole number of steps.');
      throw new Error('Invalid step count.');
    }

    setError(null);
    addSimulatedSteps(amount);
    setValue('');
    // Health, walking stats, analytics and journey progress all live under
    // this root, so one invalidation refreshes every derived view.
    await queryClient.invalidateQueries({ queryKey: ['health'] });
  };

  return (
    <View style={styles.container}>
      <View style={styles.summaryRow}>
        <Text style={textStyles.body}>Simulated today</Text>
        <Text style={styles.total}>{formatStepCount(todayTotal)} steps</Text>
      </View>

      <View style={styles.weekRow}>
        {week.map((day) => {
          const isToday = day.date === today;

          return (
            <View
              key={day.date}
              style={[styles.day, isToday && styles.today]}
              accessibilityLabel={`${day.date}: ${day.steps} simulated steps`}
            >
              <Text style={textStyles.caption}>{formatDayLabel(day.date)}</Text>
              <Text style={styles.daySteps}>{compactSteps(day.steps)}</Text>
              <Text style={styles.dayDate}>{formatDayNumber(day.date)}</Text>
            </View>
          );
        })}
      </View>

      <Text style={textStyles.caption}>
        Seven-day simulated history, today included. Only these days have
        simulated data, and nothing is written to Health Connect.
      </Text>

      <Input
        label="Add steps to today"
        hint="Positive whole numbers only. Each submission adds to today's total."
        keyboardType="number-pad"
        inputMode="numeric"
        value={value}
        maxLength={7}
        onChangeText={(text) => {
          setValue(text.replace(/[^0-9]/g, ''));
          setError(null);
        }}
        error={error}
      />

      <View style={styles.buttonRow}>
        <Button
          variant="secondary"
          icon={stepOverlayVisible ? 'eye-off-outline' : 'eye-outline'}
          label={stepOverlayVisible ? 'Hide Counter' : 'Show Counter'}
          accessibilityLabel={
            stepOverlayVisible
              ? 'Hide the floating step counter'
              : 'Show the floating step counter'
          }
          onPress={() => setStepOverlayVisible(!stepOverlayVisible)}
          style={styles.buttonItem}
        />
        <KitProvider scheme={mode}>
          <StatefulButton
            variant="secondary"
            loadingText="Adding…"
            successText="Added"
            errorText="Invalid"
            onPress={submitSteps}
          >
            Add steps
          </StatefulButton>
        </KitProvider>
      </View>
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    container: {
      gap: spacing.md,
      paddingTop: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    total: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    weekRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    day: {
      flexGrow: 1,
      minWidth: 40,
      alignItems: 'center',
      gap: 2,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.xs,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceInset,
    },
    today: {
      borderColor: colors.primary,
    },
    daySteps: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    dayDate: {
      fontSize: fontSizes.xs,
      color: colors.textMuted,
    },
    buttonRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
    },
    buttonItem: {
      flexGrow: 1,
    },
  });
