import { METERS_PER_MILE } from '../saved-routes/savedRouteMapping.js';
import { DEFAULT_STRIDE_LENGTH_METERS, stepsToMeters } from '../health/walkingStats.js';
import { startOfLocalDay } from '../health/validation.js';
import { buildRouteProgress } from './routeProgressGeometry.js';

export { formatStepCount } from '../health/walkingStats.js';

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

export function journeyProgressQueryKey(
  journeyId,
  startedAt,
  source = 'health-connect',
  strideLengthMeters = DEFAULT_STRIDE_LENGTH_METERS,
) {
  return [
    ...JOURNEY_PROGRESS_QUERY_ROOT,
    journeyId,
    startedAt,
    source,
    strideLengthMeters,
  ];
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
 * True when a journey started before the current local day, so its "today"
 * portion has to be read from local midnight instead of from started_at.
 */
export function journeyCountsFromToday(journey, now = new Date()) {
  const started = new Date(journey?.startedAt);

  if (Number.isNaN(started.getTime())) {
    return false;
  }

  return started < startOfLocalDay(now);
}

/**
 * Progress for one journey from the activity Health Connect aggregated for
 * its own time range.
 *
 * `steps` keeps its original meaning. Optional activity values let a real
 * Health Connect distance record replace the step estimate, and let the
 * today's-portion overlay be drawn without being added to cumulative progress
 * a second time (it is already part of the journey total).
 */
export function calculateJourneyProgress(journey, steps, options = {}) {
  const routeMeters = Number(journey?.snapshot?.distance_meters);
  const routeMiles = Number(journey?.route?.distanceMiles);

  if (!Number.isFinite(routeMeters) || routeMeters <= 0) {
    return null;
  }

  if (!Number.isFinite(routeMiles) || routeMiles <= 0) {
    return null;
  }

  const recordedDistance = Number(options.distanceMeters);
  const hasRecordedDistance =
    options.distanceMeters !== null &&
    options.distanceMeters !== undefined &&
    Number.isFinite(recordedDistance) &&
    recordedDistance >= 0;
  const hasSteps =
    steps !== null && steps !== undefined && Number.isFinite(Number(steps));

  if (!hasRecordedDistance && !hasSteps) {
    return null;
  }

  const strideLengthMeters =
    options.strideLengthMeters ?? DEFAULT_STRIDE_LENGTH_METERS;
  const travelledMeters = hasRecordedDistance
    ? recordedDistance
    : stepsToMeters(steps, strideLengthMeters);
  const completedMeters = Math.min(Math.max(travelledMeters, 0), routeMeters);
  const progress = completedMeters / routeMeters;

  const recordedToday = Number(options.todayDistanceMeters);
  const hasRecordedToday =
    options.todayDistanceMeters !== null &&
    options.todayDistanceMeters !== undefined &&
    Number.isFinite(recordedToday) &&
    recordedToday >= 0;
  const hasTodaySteps =
    options.todaySteps !== null &&
    options.todaySteps !== undefined &&
    Number.isFinite(Number(options.todaySteps));
  const todayMeters = Math.min(
    Math.max(
      hasRecordedToday
        ? recordedToday
        : hasTodaySteps
          ? stepsToMeters(options.todaySteps, strideLengthMeters)
          : 0,
      0,
    ),
    completedMeters,
  );

  const routeProgress = buildRouteProgress(
    journey?.route?.geometry,
    routeMeters,
    completedMeters,
    todayMeters,
  );
  const positionMeters = routeProgress?.positionMeters ?? completedMeters;

  return {
    steps: hasSteps ? Number(steps) : null,
    distanceMeters: completedMeters,
    distanceMiles: completedMeters / METERS_PER_MILE,
    routeMeters,
    routeMiles,
    progress,
    percent: Math.min(Math.floor(progress * 100), 100),
    remainingMeters: Math.max(routeMeters - completedMeters, 0),
    remainingMiles: Math.max(routeMiles - completedMeters / METERS_PER_MILE, 0),
    todaySteps: hasTodaySteps ? Number(options.todaySteps) : null,
    todayMeters,
    todayMiles: todayMeters / METERS_PER_MILE,
    position: routeProgress?.position ?? null,
    positionMeters,
    positionMiles: positionMeters / METERS_PER_MILE,
    segments: routeProgress?.segments ?? null,
    source: options.source ?? null,
  };
}

/**
 * First journey that has reached 100% and has not already been attempted.
 * Completion is attempted one journey at a time so a single mutation cannot
 * be overwritten by another.
 *
 * Simulated progress is deliberately excluded: the simulation is an
 * application-level preview and must never complete a real journey in the
 * user's account.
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
      progress.source !== 'simulated' &&
      !attemptedIds.has(journey.id)
    );
  });

  return match ?? null;
}

