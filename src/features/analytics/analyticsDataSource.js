import { shiftDateString } from '../health/validation';
import { HISTORY_DAYS } from './stepHistory';

/**
 * Analytics data source switch.
 *
 * `true`  - show deterministic sample step data (useful until a device with
 *           Health Connect history is available).
 * `false` - use the real daily step totals from Health Connect.
 *
 * The Analytics screen keeps both paths wired, so flipping this flag is the
 * only change needed.
 */
export const USE_PLACEHOLDER_STEP_DATA = false;

/**
 * Sparse demo values that deliberately hit every part of the yellow-to-green
 * scale, including very low days (200, 1,000, 1,500 steps).
 */
const DEMO_STEP_VALUES = [200, 1000, 1500, 3600, 6200, 8800, 11500];

/** Small deterministic noise generator so the sample data is stable. */
function noise(seed) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Builds one year of sample days, oldest first, including some days with no
 * data (null) so the missing-data styling is visible. The last week is above
 * the daily goal to produce a realistic streak, and a sparse demo schedule
 * covers every completion shade.
 */
export function getPlaceholderStepHistory(today) {
  return Array.from({ length: HISTORY_DAYS }, (_, index) => {
    const date = shiftDateString(today, index - (HISTORY_DAYS - 1));
    const daysAgo = HISTORY_DAYS - 1 - index;
    const seed = index + 1;

    let steps;

    if (daysAgo === 0) {
      // Today is still in progress.
      steps = 6400;
    } else if (daysAgo <= 7) {
      steps = 10400 + Math.round(noise(seed) * 2600);
    } else if (daysAgo === 8) {
      steps = 7200;
    } else if (index % 23 === 0) {
      steps = DEMO_STEP_VALUES[Math.floor(index / 23) % DEMO_STEP_VALUES.length];
    } else if (noise(seed * 0.73) < 0.07) {
      steps = null;
    } else {
      steps = Math.round(3200 + noise(seed * 1.37) * 12600);
    }

    return { date, steps };
  });
}
