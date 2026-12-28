import { readDistanceBetween, readStepsBetween } from './health';
import { readSimulatedStepsBetween } from './simulatedSteps';
import { normalizeCreatedAt } from './stepEligibility';
import { stepsToMeters } from './walkingStats';

/**
 * One activity-read pipeline shared by real Health Connect data and the
 * application-level simulator. Journey progress only ever consumes this
 * shape, so simulated activity goes through exactly the same calculations
 * as device activity.
 */

export const ACTIVITY_SOURCE = Object.freeze({
  HEALTH_CONNECT: 'health-connect',
  SIMULATED: 'simulated',
});

/**
 * Reads steps and, when the platform exposes it, distance for one range.
 *
 * Distance is optional: builds without a distance reader (and platforms
 * without Health Connect) fall back to the existing stride-based conversion.
 * The step read stays authoritative for whether data exists at all.
 */
function clampStartToCreatedAt(startTime, createdAt) {
  const createdAtIso = normalizeCreatedAt(createdAt);
  if (!createdAtIso) {
    return startTime;
  }

  return createdAtIso > startTime ? createdAtIso : startTime;
}

export async function readActivityBetween(
  startTime,
  endTime,
  { simulate = false, strideLengthMeters, createdAt = null } = {},
) {
  if (simulate) {
    const result = await readSimulatedStepsBetween(startTime, endTime);

    return {
      ...result,
      distanceMeters:
        result.steps === null ? null : stepsToMeters(result.steps, strideLengthMeters),
      distanceSource: 'estimated',
      source: ACTIVITY_SOURCE.SIMULATED,
    };
  }

  const effectiveStart = clampStartToCreatedAt(startTime, createdAt);
  if (new Date(endTime).getTime() <= new Date(effectiveStart).getTime()) {
    return {
      startTime: effectiveStart,
      endTime,
      steps: null,
      distanceMeters: null,
      distanceSource: 'estimated',
      source: ACTIVITY_SOURCE.HEALTH_CONNECT,
      eligibility: 'ineligible',
    };
  }

  const stepsResult = await readStepsBetween(effectiveStart, endTime);
  let distanceMeters = null;

  try {
    const distanceResult = await readDistanceBetween(effectiveStart, endTime);
    distanceMeters = distanceResult?.meters ?? null;
  } catch (error) {
    // A failed distance read must never hide step-based progress.
    distanceMeters = null;
  }

  const estimatedMeters =
    stepsResult.steps === null
      ? null
      : stepsToMeters(stepsResult.steps, strideLengthMeters);

  return {
    ...stepsResult,
    distanceMeters: distanceMeters ?? estimatedMeters,
    distanceSource: distanceMeters === null ? 'estimated' : 'health-connect',
    source: ACTIVITY_SOURCE.HEALTH_CONNECT,
  };
}
