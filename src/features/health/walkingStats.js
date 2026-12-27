/**
 * Walking statistics derived from Health Connect step data.
 *
 * The Health Connect integration exposes step counts only, so distance is
 * estimated from the step count using an average walking stride.
 */

/** Default daily step goal used for the Home page progress indicators. */
export const DAILY_STEP_GOAL = 10000;

/** Average adult walking stride (about 2.5 ft). */
export const STRIDE_LENGTH_METERS = 0.762;

const METERS_PER_MILE = 1609.344;

function toStepCount(value) {
  return Number.isFinite(value) ? Math.max(value, 0) : 0;
}

/** Estimates walked meters from a step count. */
export function stepsToMeters(steps) {
  return toStepCount(steps) * STRIDE_LENGTH_METERS;
}

/** Estimates walked miles from a step count. */
export function stepsToMiles(steps) {
  return stepsToMeters(steps) / METERS_PER_MILE;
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
