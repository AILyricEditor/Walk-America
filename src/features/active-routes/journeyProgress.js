import { stepsToMeters, stepsToMiles } from '../health/walkingStats';

/**
 * Health Connect journey progress helpers.
 *
 * Every journey is measured independently from its own started_at instant.
 * Nothing here is persisted: steps and progress stay in React Query's cache.
 */

export const JOURNEY_PROGRESS_QUERY_ROOT = ['health', 'journey-progress'];

export const JOURNEY_PROGRESS_STATE = Object.freeze({
  BLOCKED: 'blocked',
  LOADING: 'loading',
  READY: 'ready',
  NO_DATA: 'no-data',
  ERROR: 'error',
});

export function journeyProgressQueryKey(journeyId, startedAt) {
  return [...JOURNEY_PROGRESS_QUERY_ROOT, journeyId, startedAt];
}

/**
 * The exact Health Connect read window for one journey. started_at is an
 * absolute instant, so this boundary does not depend on the device timezone.
 */
export function journeyStepRange(journey, now = new Date()) {
  const start = new Date(journey?.startedAt);

  if (Number.isNaN(start.getTime())) {
    throw new Error('Journey start time is invalid.');
  }

  const end = now instanceof Date ? now : new Date(now);

  if (Number.isNaN(end.getTime())) {
    throw new Error('Current time is invalid.');
  }

  return {
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  };
}

/**
 * Progress for one journey from the steps Health Connect aggregated for its
 * own time range. A null step total means no activity data, not zero steps.
 */
export function calculateJourneyProgress(journey, steps) {
  if (steps === null || steps === undefined) {
    return null;
  }

  const routeMeters = Number(journey?.snapshot?.distance_meters);
  const routeMiles = Number(journey?.route?.distanceMiles);

  if (!Number.isFinite(routeMeters) || routeMeters <= 0) {
    return null;
  }

  if (!Number.isFinite(routeMiles) || routeMiles <= 0) {
    return null;
  }

  const distanceMeters = stepsToMeters(steps);
  const distanceMiles = stepsToMiles(steps);
  const progress = Math.min(distanceMeters / routeMeters, 1);

  return {
    steps,
    distanceMeters,
    distanceMiles,
    routeMeters,
    routeMiles,
    progress,
    percent: Math.min(Math.floor(progress * 100), 100),
    remainingMeters: Math.max(routeMeters - distanceMeters, 0),
    remainingMiles: Math.max(routeMiles - distanceMiles, 0),
  };
}

/**
 * First journey that has reached 100% and has not already been attempted.
 * Completion is attempted one journey at a time so a single mutation cannot
 * be overwritten by another.
 */
export function findCompletableJourney(
  journeys = [],
  progressById = {},
  attemptedIds = new Set(),
) {
  const match = journeys.find((journey) => {
    const progress = progressById[journey.id];

    return (
      progress?.state === JOURNEY_PROGRESS_STATE.READY &&
      progress.progress >= 1 &&
      !attemptedIds.has(journey.id)
    );
  });

  return match ?? null;
}

/** Thousands-separated step count, or -- when the value is missing. */
export function formatStepCount(steps) {
  if (!Number.isFinite(Number(steps))) {
    return '--';
  }

  return Math.round(Number(steps))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
