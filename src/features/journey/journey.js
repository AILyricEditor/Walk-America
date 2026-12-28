import { stepsToMiles } from '../health/walkingStats';

/**
 * Approximate coast-to-coast walking distance across the continental US.
 * Used as the journey scale for the progress shown on Home and Profile.
 */
export const CONTINENTAL_US_MILES = 2800;

/**
 * Summarizes a window of daily step records into journey progress.
 * Only days that actually have Health Connect data contribute distance.
 */
export function summarizeJourney(days = [], { strideLengthMeters } = {}) {
  const tracked = days.filter(
    (day) => day.steps !== null && day.steps !== undefined,
  );
  const totalSteps = tracked.reduce((total, day) => total + day.steps, 0);
  const miles = stepsToMiles(totalSteps, strideLengthMeters);
  const progress = Math.min(miles / CONTINENTAL_US_MILES, 1);

  return {
    trackedDays: tracked.length,
    totalSteps,
    miles,
    progress,
    remainingMiles: Math.max(CONTINENTAL_US_MILES - miles, 0),
  };
}
