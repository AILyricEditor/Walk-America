import { readDailyStepHistory, readDailySteps, readStepsBetween } from './health';
import { readSimulatedSteps, readSimulatedStepsBetween } from './simulatedSteps.js';
import {
  clampDateRangeToEligibility,
  clampRangeToEligibility,
  classifyHistoryDay,
  endOfLocalDayIso,
  isDateBeforeCreation,
  isDateCreationDay,
  normalizeCreatedAt,
  startOfLocalDayIso,
} from './stepEligibility.js';
import { normalizeStepCount, toLocalDateString } from './validation.js';

/**
 * Eligibility-aware Health Connect reads.
 *
 * These wrappers enforce the account-creation cutoff (profiles.created_at).
 * They never fabricate data: ineligible ranges return null, and unavailable
 * Health Connect aggregates remain null.
 */

function emptyRangeResult(startTime, endTime) {
  return { startTime, endTime, steps: null };
}

export async function readEligibleDailySteps(date, { createdAt, simulate = false } = {}) {
  if (!simulate && isDateBeforeCreation(date, createdAt)) {
    return { date, steps: null };
  }

  if (!simulate && isDateCreationDay(date, createdAt)) {
    const startTime = normalizeCreatedAt(createdAt);
    const endTime = endOfLocalDayIso(date);
    if (!startTime) {
      return readDailySteps(date);
    }
    const result = await readStepsBetween(startTime, endTime);
    return { date, steps: normalizeStepCount(result.steps) };
  }

  return simulate ? readSimulatedSteps(date) : readDailySteps(date);
}

export async function readEligibleDailyStepHistory(
  startDate,
  endDate,
  { createdAt, simulate = false } = {},
) {
  if (simulate) {
    // Simulation is an explicit app-level source; it does not represent
    // Health Connect records and should not be constrained by account age.
    if (typeof readDailyStepHistory === 'function') {
      // web/native shim shape differs; simulated path below uses per-day reads.
    }
    const dates = [];
    const cursor = new Date(`${startDate}T00:00:00`);
    const last = new Date(`${endDate}T00:00:00`);
    while (cursor.getTime() <= last.getTime()) {
      dates.push(toLocalDateString(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    // readSimulatedSteps is synchronous-ish in effect but returns a Promise.
    const result = [];
    for (const date of dates) {
      // eslint-disable-next-line no-await-in-loop
      result.push(await readSimulatedSteps(date));
    }
    return result;
  }

  const clamped = clampDateRangeToEligibility(startDate, endDate, createdAt);
  if (!clamped) {
    // Entire range is before account creation.
    const dates = [];
    const cursor = new Date(`${startDate}T00:00:00`);
    const last = new Date(`${endDate}T00:00:00`);
    while (cursor.getTime() <= last.getTime()) {
      dates.push({ date: toLocalDateString(cursor), steps: null });
      cursor.setDate(cursor.getDate() + 1);
    }
    return dates;
  }

  const beforeCreation = [];
  if (clamped.startDate > startDate) {
    const cursor = new Date(`${startDate}T00:00:00`);
    const createdStart = new Date(`${clamped.startDate}T00:00:00`);
    while (cursor.getTime() < createdStart.getTime()) {
      beforeCreation.push({ date: toLocalDateString(cursor), steps: null });
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  const results = [];
  let rangeStart = clamped.startDate;
  const creationDay = isDateCreationDay(clamped.startDate, createdAt)
    ? clamped.startDate
    : null;

  // Read the creation day with an exact timestamp range when needed.
  if (creationDay) {
    const creationStart = normalizeCreatedAt(createdAt);
    const creationEnd = endOfLocalDayIso(creationDay);
    if (creationStart && new Date(creationEnd).getTime() > new Date(creationStart).getTime()) {
      // eslint-disable-next-line no-await-in-loop
      const creationResult = await readStepsBetween(creationStart, creationEnd);
      results.push({ date: creationDay, steps: normalizeStepCount(creationResult.steps) });
    } else {
      results.push({ date: creationDay, steps: null });
    }

    // Advance past creation day.
    const next = new Date(`${creationDay}T00:00:00`);
    next.setDate(next.getDate() + 1);
    rangeStart = toLocalDateString(next);
  }

  if (rangeStart <= clamped.endDate) {
    const history = await readDailyStepHistory(rangeStart, clamped.endDate);
    history.forEach((day) => {
      // Defensive: never count pre-creation dates if they slip through.
      const classification = classifyHistoryDay(day.date, createdAt);
      if (!classification.eligible) {
        results.push({ date: day.date, steps: null });
        return;
      }
      results.push({ date: day.date, steps: normalizeStepCount(day.steps) });
    });
  }

  return [...beforeCreation, ...results];
}

export async function readEligibleStepsBetween(
  startTime,
  endTime,
  { createdAt, simulate = false } = {},
) {
  if (simulate) {
    return readSimulatedStepsBetween(startTime, endTime);
  }

  const range = clampRangeToEligibility({ startTime, endTime }, createdAt);
  if (!range) {
    return emptyRangeResult(startTime, endTime);
  }

  return readStepsBetween(range.startTime, range.endTime);
}


