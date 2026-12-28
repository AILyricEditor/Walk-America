import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import {
  getPermissionStatus,
  isAvailable,
  openHealthConnectSettings,
  requestStepsPermission,
} from './health';
import { readEligibleDailySteps } from './eligibleSteps';
import { shiftDateString } from './validation';
import { isDateBeforeCreation } from './stepEligibility';
import { useStepAchievementAwards } from './useStepAchievementAwards';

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

export const WALKING_STATUS = {
  CHECKING: 'checking',
  UNAVAILABLE: 'unavailable',
  PERMISSION_REQUIRED: 'permission-required',
  LOADING: 'loading',
  ERROR: 'error',
  READY: 'ready',
};

const WEEK_DAYS = 7;
const MAX_STREAK_DAYS = 30;
const REFRESH_INTERVAL_MS = 60 * 1000;

/**
 * Reads the last week of steps plus the current streak. The loop stops as
 * soon as the streak breaks (after at least one full week of reads).
 */
async function readStepHistory(today, { simulate = false, createdAt = null } = {}) {
  const days = [];
  let streak = 0;
  let countingStreak = true;
  let todaySkipped = false;

  for (let offset = 0; offset < MAX_STREAK_DAYS; offset += 1) {
    const date = shiftDateString(today, -offset);

    // Never count or query before account creation.
    if (!simulate && isDateBeforeCreation(date, createdAt)) {
      if (offset < WEEK_DAYS) {
        days.push({ date, steps: null });
      }
      // No eligible history exists before account creation.
      countingStreak = false;
      if (offset + 1 >= WEEK_DAYS) {
        break;
      }
      continue;
    }

    const { steps } = await readEligibleDailySteps(date, { simulate, createdAt });

    if (offset < WEEK_DAYS) {
      days.push({ date, steps });
    }

    if (countingStreak) {
      if ((steps ?? 0) > 0) {
        streak += 1;
      } else if (steps === null) {
        // Missing/unavailable data is not evidence of a missed day.
      } else if (offset === 0 && !todaySkipped) {
        // Today is still in progress, so keep yesterday's streak alive.
        todaySkipped = true;
      } else {
        countingStreak = false;
      }
    }

    if (!countingStreak && offset + 1 >= WEEK_DAYS) {
      break;
    }
  }

  return {
    days,
    todaySteps: days[0]?.steps ?? null,
    weekTotal: days.reduce((total, day) => total + (day.steps ?? 0), 0),
    streak,
  };
}

export function walkingStatsQueryKey(today, source = 'health-connect') {
  return ['health', 'walking-stats', today, source];
}

/**
 * Combines Health Connect availability, the existing step permission and the
 * real step history for the Home page. Reuses the existing health functions;
 * no new permissions are requested.
 */
export function useWalkingStats(today) {
  const { profile } = useAuth();
  const createdAt = profile?.created_at ?? null;
  const { simulateStepsEnabled } = useHealthSettings();
  const queryClient = useQueryClient();
  const [availability, setAvailability] = useState({
    status: AVAILABILITY.CHECKING,
    message: null,
  });
  const [permission, setPermission] = useState(PERMISSION.CHECKING);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState(null);
  const wasCanReadRef = useRef(false);

  const checkConnection = useCallback(async () => {
    try {
      const result = await isAvailable();

      if (!result.available) {
        setAvailability({ status: AVAILABILITY.UNAVAILABLE, message: result.message });
        return;
      }

      setAvailability({ status: AVAILABILITY.READY, message: null });

      const status = await getPermissionStatus();
      setPermission(status.granted ? PERMISSION.GRANTED : PERMISSION.DENIED);
    } catch (error) {
      setAvailability({
        status: AVAILABILITY.UNAVAILABLE,
        message: error.message ?? 'Unable to check Health Connect.',
      });
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  const requestPermission = useCallback(async () => {
    if (connecting) {
      return;
    }

    setConnecting(true);
    setConnectError(null);

    try {
      const result = await requestStepsPermission();
      setPermission(result.granted ? PERMISSION.GRANTED : PERMISSION.DENIED);

      if (!result.granted) {
        setConnectError(
          'Health Connect permission was not granted. Opening Health Connect settings so you can allow step access.',
        );
        try {
          await openHealthConnectSettings();
        } catch {
          // If settings cannot be opened, keep the message visible.
        }
      }
    } catch (error) {
      setConnectError(error.message ?? 'Unable to request Health Connect permission.');
    } finally {
      setConnecting(false);
    }
  }, [connecting]);

  // Simulation is an explicit source switch: while it is on, the app reads
  // the simulated seven-day history instead of Health Connect.
  const simulateSteps = simulateStepsEnabled;
  const canRead =
    simulateSteps ||
    (availability.status === AVAILABILITY.READY && permission === PERMISSION.GRANTED);
  const canReadRealSteps =
    !simulateSteps &&
    availability.status === AVAILABILITY.READY &&
    permission === PERMISSION.GRANTED;

  useEffect(() => {
    const wasCanRead = wasCanReadRef.current;
    wasCanReadRef.current = canRead;
    if (canRead && !wasCanRead) {
      queryClient.invalidateQueries({ queryKey: ['health', 'walking-stats'] });
    }
  }, [canRead, queryClient]);

  // Evaluate real Health Connect lifetime totals for step achievements.
  // No-ops when signed out, unavailable, permission denied, or simulated.
  useStepAchievementAwards({ canReadRealSteps, createdAt });

  const stepsQuery = useQuery({
    queryKey: walkingStatsQueryKey(
      today,
      simulateSteps ? 'simulated' : 'health-connect',
    ),
    queryFn: () => readStepHistory(today, { simulate: simulateSteps, createdAt }),
    enabled: canRead && Boolean(today),
    retry: false,
    // Picks up new Health Connect data while the app is open.
    refetchInterval: canRead ? REFRESH_INTERVAL_MS : false,
  });

  const { refetch } = stepsQuery;

  const refresh = useCallback(() => {
    checkConnection();
    queryClient.invalidateQueries({ queryKey: ['health', 'walking-stats'] });
  }, [checkConnection, queryClient]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });

    return () => subscription.remove();
  }, [refresh]);

  let status = WALKING_STATUS.READY;
  let message = null;

  if (availability.status === AVAILABILITY.UNAVAILABLE && !simulateSteps) {
    status = WALKING_STATUS.UNAVAILABLE;
    message = availability.message;
  } else if (
    availability.status === AVAILABILITY.CHECKING ||
    (!simulateSteps && permission === PERMISSION.CHECKING)
  ) {
    status = WALKING_STATUS.CHECKING;
  } else if (!simulateSteps && permission === PERMISSION.DENIED) {
    status = WALKING_STATUS.PERMISSION_REQUIRED;
  } else if (stepsQuery.isPending) {
    status = WALKING_STATUS.LOADING;
  } else if (stepsQuery.isError) {
    status = WALKING_STATUS.ERROR;
    message = stepsQuery.error?.message ?? 'Could not read steps from Health Connect.';
  }

  return {
    status,
    message,
    simulated: simulateSteps,
    steps: stepsQuery.data?.todaySteps ?? null,
    weekTotal: stepsQuery.data?.weekTotal ?? null,
    streak: stepsQuery.data?.streak ?? null,
    connecting,
    connectError,
    requestPermission,
    refresh,
  };
}
