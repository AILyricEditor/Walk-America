import { assertValidDateString } from './validation';

/**
 * Simulated step totals used when Health Connect is not available and the
 * matching setting is enabled. Values stay inside the same shape the real
 * Health Connect reader returns, so every screen can consume them unchanged.
 */

/** Inclusive range for a simulated day. */
export const SIMULATED_MIN_STEPS = 1;
export const SIMULATED_MAX_STEPS = 20000;

const SIMULATED_RANGE = SIMULATED_MAX_STEPS - SIMULATED_MIN_STEPS + 1;

/** FNV-1a hash of the date string. */
function hashDate(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

/**
 * One random-looking step count per calendar date. Seeding by date keeps the
 * value stable across refetches, screens and app restarts, so the simulated
 * history behaves like real step data instead of changing on every read.
 */
export function simulatedStepsForDate(date) {
  assertValidDateString(date);
  return SIMULATED_MIN_STEPS + (hashDate(date) % SIMULATED_RANGE);
}

/** Mirrors `readDailySteps` so callers can swap the data source. */
export async function readSimulatedSteps(date) {
  return { date, steps: simulatedStepsForDate(date) };
}
