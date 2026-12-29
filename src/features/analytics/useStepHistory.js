import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import {
  SYNC_ERROR,
  checkHealthConnection,
  friendlySyncMessage,
  getRateLimitDelayMs,
  guardedRead,
  requestHealthStepsPermission,
  useHealthSync,
} from '../health/healthSync';
import { readEligibleDailyStepHistory } from '../health/eligibleSteps';
import { shiftDateString } from '../health/validation';
import { HISTORY_DAYS } from './stepHistory';

export const HISTORY_STATUS = {
  CHECKING: 'checking',
  UNAVAILABLE: 'unavailable',
  PERMISSION_REQUIRED: 'permission-required',
  LOADING: 'loading',
  ERROR: 'error',
  READY: 'ready',
};

const REFRESH_INTERVAL_MS = 60 * 1000;

/**
 * Reads a year of daily step totals, oldest first. Real data comes from
 * Health Connect history in a single native range read, with the
 * account-creation cutoff applied (creation day uses an exact timestamp
 * range). Simulated data remains app-level only.
 */
async function readStepHistory(today, { simulate = false, createdAt = null } = {}) {
  const startDate = shiftDateString(today, -(HISTORY_DAYS - 1));
  return readEligibleDailyStepHistory(startDate, today, { simulate, createdAt });
}

export function stepHistoryQueryKey(today, source = 'health-connect') {
  return ['health', 'step-history', today, source];
}

/**
 * Availability, permission and one year of step history for the Analytics
 * screen. Reuses the existing Health Connect functions and requests no new
 * permissions.
 */
export function useStepHistory(
  today,
  { enabled = true, refreshIntervalMs = REFRESH_INTERVAL_MS } = {},
) {
  const { profile } = useAuth();
  const createdAt = profile?.created_at ?? null;
  const { simulateStepsEnabled } = useHealthSettings();
  const queryClient = useQueryClient();
  const sync = useHealthSync({ enabled });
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
          'Health Connect permission was not granted. Steps cannot be read without it.',
        );
      }
    } catch {
      setConnectError('Unable to request Health Connect permission right now. Please try again.');
    } finally {
      setConnecting(false);
    }
  }, [connecting]);

  // Simulation is an explicit source switch: while it is on, the app reads
  // the simulated seven-day history instead of Health Connect.
  const simulateSteps =
    enabled && simulateStepsEnabled;
  const canRead =
    enabled &&
    (simulateSteps ||
      (sync.availability === 'ready' && sync.permission !== 'denied'));

  useEffect(() => {
    const wasCanRead = wasCanReadRef.current;
    wasCanReadRef.current = canRead;
    if (canRead && !wasCanRead) {
      queryClient.invalidateQueries({ queryKey: ['health', 'step-history'] });
    }
  }, [canRead, queryClient]);

  const historyQueryKey = stepHistoryQueryKey(
    today,
    simulateSteps ? 'simulated' : 'health-connect',
  );
  const historyQuery = useQuery({
    queryKey: historyQueryKey,
    queryFn: () =>
      simulateSteps
        ? readStepHistory(today, { simulate: true, createdAt })
        : guardedRead(historyQueryKey.join('|'), () =>
            readStepHistory(today, { simulate: false, createdAt }),
          ),
    enabled: canRead && Boolean(today),
    retry: false,
    refetchInterval:
      canRead && refreshIntervalMs
        ? sync.errorKind === SYNC_ERROR.RATE_LIMITED && getRateLimitDelayMs() > 0
          ? getRateLimitDelayMs()
          : refreshIntervalMs
        : false,
  });

  const { refetch } = historyQuery;

  const refresh = useCallback(() => {
    if (!enabled) {
      return;
    }

    checkHealthConnection({ force: true });
    queryClient.invalidateQueries({ queryKey: ['health', 'step-history'] });
  }, [enabled, queryClient]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });

    return () => subscription.remove();
  }, [refresh]);

  let status = HISTORY_STATUS.READY;
  let message = null;

  if (!enabled) {
    status = HISTORY_STATUS.READY;
  } else if (sync.availability === 'unavailable' && !simulateSteps) {
    status = HISTORY_STATUS.UNAVAILABLE;
    message = friendlySyncMessage(SYNC_ERROR.UNAVAILABLE);
  } else if (sync.availability === 'checking' && !simulateSteps) {
    status = HISTORY_STATUS.CHECKING;
  } else if (!simulateSteps && sync.permission === 'denied') {
    status = HISTORY_STATUS.PERMISSION_REQUIRED;
  } else if (historyQuery.isPending) {
    status = HISTORY_STATUS.LOADING;
  } else if (historyQuery.isError) {
    status =
      historyQuery.error?.kind === SYNC_ERROR.PERMISSION
        ? HISTORY_STATUS.PERMISSION_REQUIRED
        : historyQuery.error?.kind === SYNC_ERROR.UNAVAILABLE
          ? HISTORY_STATUS.UNAVAILABLE
          : HISTORY_STATUS.ERROR;
    message = friendlySyncMessage(historyQuery.error?.kind ?? SYNC_ERROR.ERROR);
  }

  return {
    status,
    message,
    simulated: simulateSteps,
    days: historyQuery.data ?? [],
    isFetching: historyQuery.isFetching,
    connecting,
    connectError,
    requestPermission,
    refresh,
    syncErrorKind: simulateSteps
      ? null
      : (historyQuery.error?.kind ?? sync.errorKind ?? null),
  };
}
