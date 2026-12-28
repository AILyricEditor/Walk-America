/**
 * Walking statistics derived from Health Connect step data.
 *
 * Distance is estimated from steps using the user's stride length
 * (profiles.stride_length_meters). Default is 0.75m for new users.
 */

/** Default daily step goal used for the Home page progress indicators. */
export const DAILY_STEP_GOAL = 10000;

/** Default average adult walking stride length (meters). */
export const DEFAULT_STRIDE_LENGTH_METERS = 0.75;

/** Backward-compatible export name used by older code. */
export const STRIDE_LENGTH_METERS = DEFAULT_STRIDE_LENGTH_METERS;

export const MIN_STRIDE_LENGTH_METERS = 0.3;
export const MAX_STRIDE_LENGTH_METERS = 1.5;

const METERS_PER_MILE = 1609.344;

function toStepCount(value) {
  return Number.isFinite(value) ? Math.max(value, 0) : 0;
}

export function normalizeStrideLengthMeters(value) {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(numeric)) {
    return DEFAULT_STRIDE_LENGTH_METERS;
  }
  if (numeric < MIN_STRIDE_LENGTH_METERS || numeric > MAX_STRIDE_LENGTH_METERS) {
    return DEFAULT_STRIDE_LENGTH_METERS;
  }
  return Math.round(numeric * 100) / 100;
}

/** Estimates walked meters from a step count. */
export function stepsToMeters(steps, strideLengthMeters = DEFAULT_STRIDE_LENGTH_METERS) {
  const stride = normalizeStrideLengthMeters(strideLengthMeters);
  return toStepCount(steps) * stride;
}

/** Estimates walked miles from a step count. */
export function stepsToMiles(steps, strideLengthMeters = DEFAULT_STRIDE_LENGTH_METERS) {
  return stepsToMeters(steps, strideLengthMeters) / METERS_PER_MILE;
}

/** Fraction of the daily goal reached, clamped to 0..1. */
export function stepGoalProgress(steps) {
  return Math.min(toStepCount(steps) / DAILY_STEP_GOAL, 1);
}

export function formatMiles(miles) {
  return `${miles.toFixed(1)} mi`;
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
