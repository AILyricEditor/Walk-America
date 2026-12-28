import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import {
  getPermissionStatus,
  isAvailable,
  requestStepsPermission,
} from '../health/health';
import { readEligibleDailyStepHistory } from '../health/eligibleSteps';
import { shiftDateString } from '../health/validation';
import { HISTORY_DAYS } from './stepHistory';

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
    if (!enabled) {
      return undefined;
    }

    checkConnection();
  }, [checkConnection, enabled]);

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
          'Health Connect permission was not granted. Steps cannot be read without it.',
        );
      }
    } catch (error) {
      setConnectError(error.message ?? 'Unable to request Health Connect permission.');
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
      (availability.status === AVAILABILITY.READY &&
        permission === PERMISSION.GRANTED));

  useEffect(() => {
    const wasCanRead = wasCanReadRef.current;
    wasCanReadRef.current = canRead;
    if (canRead && !wasCanRead) {
      queryClient.invalidateQueries({ queryKey: ['health', 'step-history'] });
    }
  }, [canRead, queryClient]);

  const historyQuery = useQuery({
    queryKey: stepHistoryQueryKey(
      today,
      simulateSteps ? 'simulated' : 'health-connect',
    ),
    queryFn: () => readStepHistory(today, { simulate: simulateSteps, createdAt }),
    enabled: canRead && Boolean(today),
    retry: false,
    refetchInterval: canRead && refreshIntervalMs ? refreshIntervalMs : false,
  });

  const { refetch } = historyQuery;

  const refresh = useCallback(() => {
    if (!enabled) {
      return;
    }

    checkConnection();
    queryClient.invalidateQueries({ queryKey: ['health', 'step-history'] });
  }, [enabled, checkConnection, queryClient]);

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
  } else if (availability.status === AVAILABILITY.UNAVAILABLE && !simulateSteps) {
    status = HISTORY_STATUS.UNAVAILABLE;
    message = availability.message;
  } else if (
    availability.status === AVAILABILITY.CHECKING ||
    (!simulateSteps && permission === PERMISSION.CHECKING)
  ) {
    status = HISTORY_STATUS.CHECKING;
  } else if (!simulateSteps && permission === PERMISSION.DENIED) {
    status = HISTORY_STATUS.PERMISSION_REQUIRED;
  } else if (historyQuery.isPending) {
    status = HISTORY_STATUS.LOADING;
  } else if (historyQuery.isError) {
    status = HISTORY_STATUS.ERROR;
    message = historyQuery.error?.message ?? 'Could not read steps from Health Connect.';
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
  };
}
