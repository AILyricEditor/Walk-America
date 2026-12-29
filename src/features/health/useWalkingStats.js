import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import { openHealthConnectSettings } from './health';
import {
  SYNC_ERROR,
  checkHealthConnection,
  friendlySyncMessage,
  getRateLimitDelayMs,
  guardedRead,
  requestHealthStepsPermission,
  useHealthSync,
} from './healthSync';
import { readEligibleDailySteps } from './eligibleSteps';
import { shiftDateString } from './validation';
import { isDateBeforeCreation } from './stepEligibility';
import { useStepAchievementAwards } from './useStepAchievementAwards';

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
  // Centralized availability/permission state: checked once on mount and on
  // foreground return, not before every read (see healthSync.js).
  const sync = useHealthSync();
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState(null);
  const wasCanReadRef = useRef(false);

  const requestPermission = useCallback(async () => {
    if (connecting) {
      return;
    }

    setConnecting(true);
    setConnectError(null);

    try {
      const result = await requestHealthStepsPermission();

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
    } catch {
      setConnectError('Unable to request Health Connect permission right now. Please try again.');
    } finally {
      setConnecting(false);
    }
  }, [connecting]);

  // Simulation is an explicit source switch: while it is on, the app reads
  // the simulated seven-day history instead of Health Connect.
  const simulateSteps = simulateStepsEnabled;
  // Attempt reads directly once Health Connect is available; a permission
  // denial from the read itself flips central state to 'denied' and disables
  // further reads until permission is granted/foreground recheck.
  const canRead =
    simulateSteps ||
    (sync.availability === 'ready' && sync.permission !== 'denied');
  const canReadRealSteps =
    !simulateSteps &&
    sync.availability === 'ready' &&
    sync.permission !== 'denied';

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

  const stepsQueryKey = walkingStatsQueryKey(
    today,
    simulateSteps ? 'simulated' : 'health-connect',
  );
  const stepsQuery = useQuery({
    queryKey: stepsQueryKey,
    queryFn: () =>
      simulateSteps
        ? readStepHistory(today, { simulate: true, createdAt })
        : guardedRead(stepsQueryKey.join('|'), () =>
            readStepHistory(today, { simulate: false, createdAt }),
          ),
    enabled: canRead && Boolean(today),
    retry: false,
    // ~60s while foregrounded; rate-limit failures back off instead of looping.
    // React Query retains last good data on refetch errors, so step totals
    // are never replaced by a failed request.
    refetchInterval: canRead
      ? sync.errorKind === SYNC_ERROR.RATE_LIMITED && getRateLimitDelayMs() > 0
        ? getRateLimitDelayMs()
        : REFRESH_INTERVAL_MS
      : false,
  });

  const { refetch } = stepsQuery;

  const refresh = useCallback(() => {
    checkHealthConnection({ force: true });
    queryClient.invalidateQueries({ queryKey: ['health', 'walking-stats'] });
  }, [queryClient]);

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

  if (sync.availability === 'unavailable' && !simulateSteps) {
    status = WALKING_STATUS.UNAVAILABLE;
    message = friendlySyncMessage(SYNC_ERROR.UNAVAILABLE);
  } else if (sync.availability === 'checking' && !simulateSteps) {
    status = WALKING_STATUS.CHECKING;
  } else if (!simulateSteps && sync.permission === 'denied') {
    status = WALKING_STATUS.PERMISSION_REQUIRED;
  } else if (stepsQuery.isPending) {
    status = WALKING_STATUS.LOADING;
  } else if (stepsQuery.isError) {
    status =
      stepsQuery.error?.kind === SYNC_ERROR.PERMISSION
        ? WALKING_STATUS.PERMISSION_REQUIRED
        : stepsQuery.error?.kind === SYNC_ERROR.UNAVAILABLE
          ? WALKING_STATUS.UNAVAILABLE
          : WALKING_STATUS.ERROR;
    message = friendlySyncMessage(stepsQuery.error?.kind ?? SYNC_ERROR.ERROR);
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
    syncErrorKind: simulateSteps
      ? null
      : (stepsQuery.error?.kind ?? sync.errorKind ?? null),
  };
}
