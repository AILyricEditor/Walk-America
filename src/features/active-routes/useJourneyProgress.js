import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';
import { readActivityBetween } from '../health/activitySource';
import {
  getPermissionStatus,
  isAvailable,
  requestStepsPermission,
} from '../health/health';
import { normalizeCreatedAt } from '../health/stepEligibility';
import { readCachedJourneyProgress, writeCachedJourneyProgress } from '../health/progressCache';
import { syncActiveRouteProgress } from './activeRoutesApi';
import { WALKING_STATUS } from '../health/useWalkingStats';
import { startOfLocalDay, toLocalDateString } from '../health/validation';
import { simulatedHistoryRange } from '../health/simulatedSteps';
import {
  JOURNEY_PROGRESS_QUERY_ROOT,
  JOURNEY_PROGRESS_STATE,
  calculateJourneyProgress,
  journeyCountsFromToday,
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

function clampStartToCreatedAt(startTime, createdAt) {
  const createdAtIso = normalizeCreatedAt(createdAt);
  if (!createdAtIso) {
    return startTime;
  }

  return createdAtIso > startTime ? createdAtIso : startTime;
}

function toSnapshotCandidate(value) {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const steps =
    value.steps === null || value.steps === undefined ? null : Number(value.steps);
  const distanceMeters =
    value.distanceMeters === null || value.distanceMeters === undefined
      ? null
      : Number(value.distanceMeters);

  if (steps === null && distanceMeters === null) {
    return null;
  }

  const syncedAtMs = value.syncedAt ? new Date(value.syncedAt).getTime() : NaN;

  return {
    steps,
    distanceMeters,
    todaySteps: value.todaySteps ?? null,
    todayDistanceMeters: value.todayDistanceMeters ?? null,
    syncedAt: value.syncedAt ?? null,
    syncedAtMs: Number.isFinite(syncedAtMs) ? syncedAtMs : null,
    source: value.source ?? 'health-connect',
  };
}

function serverSnapshotFromJourney(journey) {
  if (!journey) {
    return null;
  }

  return toSnapshotCandidate({
    steps: journey.progressStepsTotal,
    distanceMeters: journey.progressDistanceMetersTotal,
    todaySteps: null,
    todayDistanceMeters: null,
    syncedAt: journey.progressSyncedAt,
    source: 'health-connect',
  });
}

function pickBestSnapshot(local, server) {
  const localCandidate = toSnapshotCandidate(local);
  const serverCandidate = toSnapshotCandidate(server);

  if (!localCandidate) return serverCandidate;
  if (!serverCandidate) return localCandidate;

  const localMs = localCandidate.syncedAtMs;
  const serverMs = serverCandidate.syncedAtMs;

  if (serverMs !== null && (localMs === null || serverMs >= localMs)) {
    return serverCandidate;
  }

  return localCandidate;
}

async function readJourneyRange(journey, { simulate, createdAt, strideLengthMeters }) {
  // Simulation counts the whole seven-day history shown in Settings, not
  // only activity after the journey's started_at instant. A journey started
  // today would otherwise miss today's earlier simulated windows.
  const { startTime, endTime } = simulate
    ? simulatedHistoryRange()
    : journeyStepRange(journey);
  const effectiveStart = simulate ? startTime : clampStartToCreatedAt(startTime, createdAt);

  if (new Date(endTime).getTime() <= new Date(effectiveStart).getTime()) {
    return {
      startTime: effectiveStart,
      endTime,
      steps: null,
      distanceMeters: null,
      distanceSource: 'estimated',
      source: simulate ? 'simulated' : 'health-connect',
    };
  }

  return readActivityBetween(effectiveStart, endTime, {
    simulate,
    strideLengthMeters,
    createdAt,
  });
}

async function readTodayRange({ simulate, createdAt, strideLengthMeters }) {
  const now = new Date();
  const start = startOfLocalDay(now);
  const startIso = clampStartToCreatedAt(start.toISOString(), createdAt);

  // Just after midnight the range can be empty; report no activity instead of
  // asking Health Connect for an invalid range.
  if (now.getTime() <= new Date(startIso).getTime()) {
    return {
      startTime: startIso,
      endTime: now.toISOString(),
      steps: null,
      distanceMeters: null,
    };
  }

  return readActivityBetween(startIso, now.toISOString(), {
    simulate,
    strideLengthMeters,
    createdAt,
  });
}

/**
 * Independently reads activity for every active journey, using each
 * journey's own started_at as the lower bound. A single shared read covers
 * today's portion for routes that started on an earlier day.
 *
 * Results stay in React Query's in-memory cache; nothing is written back to
 * Supabase. When simulation is active it feeds the exact same query and
 * calculation pipeline as Health Connect.
 */
export function useJourneyProgress(
  journeys = [],
  { enabled = true, refreshOnFocus = true } = {},
) {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;
  const createdAt = profile?.created_at ?? null;
  const strideLengthMeters = profile?.stride_length_meters ?? undefined;
  const queryClient = useQueryClient();
  const { simulateStepsEnabled } = useHealthSettings();
  const [availability, setAvailability] = useState({
    status: AVAILABILITY.CHECKING,
    message: null,
  });
  const [permission, setPermission] = useState(PERMISSION.CHECKING);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState(null);
  const [cachedProgress, setCachedProgress] = useState({});
  const lastSyncedRef = useRef({});
  const wasCanReadRef = useRef(false);
  const todayKey = toLocalDateString();
  const journeyIdsKey = journeys.map((journey) => journey?.id ?? '').join('|');

  useEffect(() => {
    let cancelled = false;

    async function loadCached() {
      if (!userId || journeys.length === 0) {
        if (!cancelled) setCachedProgress((prev) => (Object.keys(prev).length === 0 ? prev : {}));
        return;
      }

      const entries = await Promise.all(
        journeys.map(async (journey) => {
          const cached = await readCachedJourneyProgress(userId, journey.id);
          return [journey.id, cached];
        }),
      );

      if (!cancelled) {
        const next = {};
        entries.forEach(([id, value]) => {
          if (value) next[id] = value;
        });
        // Bail out when nothing actually changed: returning `prev` keeps
        // React from re-rendering (a fresh {} here previously fed back
        // into callers that rebuild `journeys`, looping the effect).
        setCachedProgress((prev) => {
          const prevKeys = Object.keys(prev);
          const nextKeys = Object.keys(next);
          if (prevKeys.length !== nextKeys.length) {
            return next;
          }
          const unchanged = nextKeys.every(
            (key) => JSON.stringify(prev[key]) === JSON.stringify(next[key]),
          );
          return unchanged ? prev : next;
        });
      }
    }

    loadCached();
    return () => {
      cancelled = true;
    };
  }, [userId, journeyIdsKey]);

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

  // Simulation is an explicit source switch: while it is on, journey progress
  // reads the simulated seven-day history instead of Health Connect.
  const simulateSteps = enabled && simulateStepsEnabled;
  const canRead =
    enabled &&
    (simulateSteps ||
      (availability.status === AVAILABILITY.READY &&
        permission === PERMISSION.GRANTED));
  const source = simulateSteps ? 'simulated' : 'health-connect';
  // Simulation always reads today separately: the journey total now covers
  // the whole simulated week, while the "today" overlay must stay one day.
  const todayFetchesJourneys =
    simulateSteps ||
    journeys.some((journey) => journeyCountsFromToday(journey));

  useEffect(() => {
    const wasCanRead = wasCanReadRef.current;
    wasCanReadRef.current = canRead;
    if (canRead && !wasCanRead) {
      queryClient.invalidateQueries({ queryKey: JOURNEY_PROGRESS_QUERY_ROOT });
    }
  }, [canRead, queryClient]);

  const queries = useQueries({
    queries: journeys.map((journey) => ({
      queryKey: journeyProgressQueryKey(
        journey.id,
        journey.startedAt,
        source,
        strideLengthMeters,
      ),
      queryFn: () =>
        readJourneyRange(journey, {
          simulate: simulateSteps,
          createdAt,
          strideLengthMeters,
        }),
      enabled: canRead,
      retry: 1,
      staleTime: PROGRESS_STALE_TIME_MS,
      refetchInterval: canRead ? REFRESH_INTERVAL_MS : false,
    })),
  });

  // One read shared by every route that started before today, instead of
  // repeating the same midnight-to-now Health Connect aggregate per route.
  const todayQuery = useQuery({
    queryKey: [...JOURNEY_PROGRESS_QUERY_ROOT, 'today', todayKey, source, strideLengthMeters],
    queryFn: () =>
      readTodayRange({ simulate: simulateSteps, createdAt, strideLengthMeters }),
    enabled: canRead && todayFetchesJourneys,
    retry: 1,
    staleTime: PROGRESS_STALE_TIME_MS,
    refetchInterval:
      canRead && todayFetchesJourneys ? REFRESH_INTERVAL_MS : false,
  });

  const refresh = useCallback(() => {
    if (!enabled) {
      return;
    }

    checkConnection();
    // Refetch active journey-progress queries. If permissions just changed,
    // the canRead transition effect above will also invalidate once enabled.
    queryClient.invalidateQueries({ queryKey: JOURNEY_PROGRESS_QUERY_ROOT });
  }, [enabled, checkConnection, queryClient]);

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
        const snapshot = !simulateSteps
          ? pickBestSnapshot(cachedProgress[journey.id], serverSnapshotFromJourney(journey))
          : null;
        if (snapshot) {
          const calculated = calculateJourneyProgress(journey, snapshot.steps, {
            distanceMeters: snapshot.distanceMeters,
            todaySteps: snapshot.todaySteps,
            todayDistanceMeters: snapshot.todayDistanceMeters,
            source: 'health-connect',
            strideLengthMeters,
          });
          if (calculated) {
            progress[journey.id] = {
              state: JOURNEY_PROGRESS_STATE.READY,
              ...calculated,
              cached: true,
              syncedAt: snapshot.syncedAt ?? null,
              snapshotSource: snapshot.source,
            };
            return;
          }
        }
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
        const snapshot = !simulateSteps
          ? pickBestSnapshot(cachedProgress[journey.id], serverSnapshotFromJourney(journey))
          : null;
        if (snapshot) {
          const calculated = calculateJourneyProgress(journey, snapshot.steps, {
            distanceMeters: snapshot.distanceMeters,
            todaySteps: snapshot.todaySteps,
            todayDistanceMeters: snapshot.todayDistanceMeters,
            source: 'health-connect',
            strideLengthMeters,
          });
          if (calculated) {
            progress[journey.id] = {
              state: JOURNEY_PROGRESS_STATE.READY,
              ...calculated,
              cached: true,
              syncedAt: snapshot.syncedAt ?? null,
              snapshotSource: snapshot.source,
            };
            return;
          }
        }
        progress[journey.id] = {
          state: JOURNEY_PROGRESS_STATE.ERROR,
          message:
            query.error?.message ?? 'Could not read steps from Health Connect.',
        };
        return;
      }

      const activity = query.data;

      if (
        !activity ||
        (activity.steps === null && activity.distanceMeters === null)
      ) {
        progress[journey.id] = { state: JOURNEY_PROGRESS_STATE.NO_DATA };
        return;
      }

      // Today's portion comes from the journey itself when it started today,
      // otherwise from the shared midnight-to-now read. It only colors the
      // already-completed section; it is never added to the total again.
      const startedToday = !journeyCountsFromToday(journey);
      const todaySteps = simulateSteps
        ? todayQuery.data?.steps
        : startedToday
          ? activity.steps
          : todayQuery.data?.steps;
      const todayDistanceMeters = simulateSteps
        ? todayQuery.data?.distanceMeters
        : startedToday
          ? activity.distanceMeters
          : todayQuery.data?.distanceMeters;
      const calculated = calculateJourneyProgress(journey, activity.steps, {
        distanceMeters: activity.distanceMeters,
        todaySteps,
        todayDistanceMeters,
        source: activity.source ?? source,
        strideLengthMeters,
      });

      if (calculated) {
        progress[journey.id] = { state: JOURNEY_PROGRESS_STATE.READY, ...calculated };
      } else {
        progress[journey.id] = { state: JOURNEY_PROGRESS_STATE.NO_DATA };
      }
    });

    return progress;
  }, [
    journeys,
    queries,
    todayQuery.data,
    canRead,
    isCheckingAccess,
    simulateSteps,
    source,
    cachedProgress,
    userId,
  ]);

  let status = WALKING_STATUS.READY;
  let message = null;

  if (!enabled) {
    status = WALKING_STATUS.READY;
  } else if (!simulateSteps && availability.status === AVAILABILITY.UNAVAILABLE) {
    status = WALKING_STATUS.UNAVAILABLE;
    message = availability.message;
  } else if (
    availability.status === AVAILABILITY.CHECKING ||
    (!simulateSteps && permission === PERMISSION.CHECKING)
  ) {
    status = WALKING_STATUS.CHECKING;
  } else if (!simulateSteps && permission === PERMISSION.DENIED) {
    status = WALKING_STATUS.PERMISSION_REQUIRED;
  } else if (
    journeys.length > 0 &&
    queries.every((query) => query.isLoading) &&
    (!todayFetchesJourneys || todayQuery.isLoading)
  ) {
    status = WALKING_STATUS.LOADING;
  }

  useEffect(() => {
    if (!userId || simulateSteps || !canRead) {
      return;
    }

    journeys.forEach((journey, index) => {
      const query = queries[index];
      const activity = query?.data;
      if (!query || query.isError || !activity) {
        return;
      }
      if (activity.steps === null && activity.distanceMeters === null) {
        return;
      }

      // Compute total distance the same way as display: prefer real HC distance.
      const routeMeters = Number(journey?.snapshot?.distance_meters);
      const hasSteps =
        activity.steps !== null &&
        activity.steps !== undefined &&
        Number.isFinite(Number(activity.steps));
      const recordedDistance = Number(activity.distanceMeters);
      const hasRecordedDistance =
        activity.distanceMeters !== null &&
        activity.distanceMeters !== undefined &&
        Number.isFinite(recordedDistance) &&
        recordedDistance >= 0;

      if (!hasSteps && !hasRecordedDistance) {
        return;
      }

      const stepsTotal = hasSteps ? Math.max(0, Math.round(Number(activity.steps))) : 0;
      const distanceMetersTotal = hasRecordedDistance
        ? Math.max(0, recordedDistance)
        : hasSteps
          ? Math.max(0, Number(activity.steps)) * 0 // placeholder, computed below
          : 0;

      // Use calculated progress for distance to keep one source of truth.
      const startedToday = !journeyCountsFromToday(journey);
      const todaySteps = startedToday ? activity.steps : todayQuery.data?.steps;
      const todayDistanceMeters = startedToday
        ? activity.distanceMeters
        : todayQuery.data?.distanceMeters;
      const calculated = calculateJourneyProgress(journey, activity.steps, {
        distanceMeters: activity.distanceMeters,
        todaySteps,
        todayDistanceMeters,
        source: activity.source ?? source,
        strideLengthMeters,
      });
      if (!calculated) {
        return;
      }

      const signature = `${journey.id}:${stepsTotal}:${Math.round(calculated.distanceMeters)}`;
      if (lastSyncedRef.current[journey.id] === signature) {
        return;
      }

      lastSyncedRef.current[journey.id] = signature;
      const syncedAt = new Date().toISOString();

      // Local cache (best-effort, cross-session on device).
      writeCachedJourneyProgress(userId, journey.id, {
        steps: activity.steps,
        distanceMeters: activity.distanceMeters,
        todaySteps,
        todayDistanceMeters,
        syncedAt,
      });

      // Server snapshot (cross-device/reinstall). Replacement only; RPC ignores stale.
      syncActiveRouteProgress({
        id: journey.id,
        stepsTotal,
        distanceMetersTotal: calculated.distanceMeters,
        syncedAt,
      }).catch(() => {
        // Allow retry on next successful read.
        if (lastSyncedRef.current[journey.id] === signature) {
          delete lastSyncedRef.current[journey.id];
        }
      });
    });
  }, [
    userId,
    simulateSteps,
    canRead,
    journeys,
    queries,
    todayQuery.data,
    source,
    strideLengthMeters,
  ]);

  return {
    status,
    message,
    canRead,
    simulated: simulateSteps,
    progressById,
    isFetching:
      queries.some((query) => query.isFetching) || todayQuery.isFetching,
    hasReadError:
      queries.some((query) => query.isError) || todayQuery.isError,
    connecting,
    connectError,
    requestPermission,
    refresh,
  };
}
