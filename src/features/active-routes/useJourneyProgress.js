import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import {
  getPermissionStatus,
  isAvailable,
  readStepsBetween,
  requestStepsPermission,
} from '../health/health';
import { WALKING_STATUS } from '../health/useWalkingStats';
import {
  JOURNEY_PROGRESS_QUERY_ROOT,
  JOURNEY_PROGRESS_STATE,
  calculateJourneyProgress,
  journeyProgressQueryKey,
  journeyStepRange,
} from './journeyProgress';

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

const REFRESH_INTERVAL_MS = 60 * 1000;
const PROGRESS_STALE_TIME_MS = 30 * 1000;

/**
 * Independently reads Health Connect steps for every active journey, using
 * each journey's own started_at as the lower bound. Results stay in React
 * Query's in-memory cache; nothing is written back to Supabase.
 */
export function useJourneyProgress(
  journeys = [],
  { enabled = true, refreshOnFocus = true } = {},
) {
  const queryClient = useQueryClient();
  const [availability, setAvailability] = useState({
    status: AVAILABILITY.CHECKING,
    message: null,
  });
  const [permission, setPermission] = useState(PERMISSION.CHECKING);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState(null);

  const checkConnection = useCallback(async () => {
    try {
      const result = await isAvailable();

      if (!result.available) {
        setAvailability({
          status: AVAILABILITY.UNAVAILABLE,
          message: result.message,
        });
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
    return undefined;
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

  const canRead =
    enabled &&
    availability.status === AVAILABILITY.READY &&
    permission === PERMISSION.GRANTED;

  const queries = useQueries({
    queries: journeys.map((journey) => ({
      queryKey: journeyProgressQueryKey(journey.id, journey.startedAt),
      queryFn: () => {
        const { startTime, endTime } = journeyStepRange(journey);
        return readStepsBetween(startTime, endTime);
      },
      enabled: canRead,
      retry: 1,
      staleTime: PROGRESS_STALE_TIME_MS,
      refetchInterval: canRead ? REFRESH_INTERVAL_MS : false,
    })),
  });

  const refresh = useCallback(() => {
    if (!enabled) {
      return;
    }

    checkConnection();

    if (canRead) {
      queryClient.refetchQueries({
        queryKey: JOURNEY_PROGRESS_QUERY_ROOT,
        type: 'active',
      });
    }
  }, [enabled, checkConnection, canRead, queryClient]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });

    return () => subscription.remove();
  }, [enabled, refresh]);

  useFocusEffect(
    useCallback(() => {
      if (enabled && refreshOnFocus) {
        refresh();
      }
    }, [enabled, refreshOnFocus, refresh]),
  );

  const isCheckingAccess =
    availability.status === AVAILABILITY.CHECKING ||
    permission === PERMISSION.CHECKING;

  const progressById = useMemo(() => {
    const progress = {};

    journeys.forEach((journey, index) => {
      const query = queries[index];

      if (!canRead) {
        progress[journey.id] = {
          state: isCheckingAccess
            ? JOURNEY_PROGRESS_STATE.LOADING
            : JOURNEY_PROGRESS_STATE.BLOCKED,
        };
        return;
      }

      if (!query || query.isLoading) {
        progress[journey.id] = { state: JOURNEY_PROGRESS_STATE.LOADING };
        return;
      }

      if (query.isError) {
        progress[journey.id] = {
          state: JOURNEY_PROGRESS_STATE.ERROR,
          message:
            query.error?.message ?? 'Could not read steps from Health Connect.',
        };
        return;
      }

      if (query.data?.steps === null || query.data?.steps === undefined) {
        progress[journey.id] = { state: JOURNEY_PROGRESS_STATE.NO_DATA };
        return;
      }

      const calculated = calculateJourneyProgress(journey, query.data.steps);
      progress[journey.id] = calculated
        ? { state: JOURNEY_PROGRESS_STATE.READY, ...calculated }
        : { state: JOURNEY_PROGRESS_STATE.NO_DATA };
    });

    return progress;
  }, [journeys, queries, canRead, isCheckingAccess]);

  let status = WALKING_STATUS.READY;
  let message = null;

  if (!enabled) {
    status = WALKING_STATUS.READY;
  } else if (availability.status === AVAILABILITY.UNAVAILABLE) {
    status = WALKING_STATUS.UNAVAILABLE;
    message = availability.message;
  } else if (
    availability.status === AVAILABILITY.CHECKING ||
    permission === PERMISSION.CHECKING
  ) {
    status = WALKING_STATUS.CHECKING;
  } else if (permission === PERMISSION.DENIED) {
    status = WALKING_STATUS.PERMISSION_REQUIRED;
  } else if (journeys.length > 0 && queries.every((query) => query.isLoading)) {
    status = WALKING_STATUS.LOADING;
  }

  return {
    status,
    message,
    canRead,
    progressById,
    isFetching: queries.some((query) => query.isFetching),
    hasReadError: queries.some((query) => query.isError),
    connecting,
    connectError,
    requestPermission,
    refresh,
  };
}
