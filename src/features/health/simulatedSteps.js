import {
  assertValidDateString,
  parseDateString,
  shiftDateString,
  toIsoTimestamp,
  toLocalDateString,
} from './validation';

/**
 * Application-level step simulation used when Health Connect is not
 * available and the matching setting is enabled.
 *
 * It produces the same normalized values the real Health Connect reader
 * returns: `readSimulatedSteps` mirrors `readDailySteps` (`{ date, steps }`)
 * and `readSimulatedStepsBetween` mirrors `readStepsBetween`
 * (`{ startTime, endTime, steps }`). Nothing here is ever written into the
 * device's Health Connect history.
 *
 * The history covers the previous seven days, including today, and is split
 * into timestamped activity windows so journey progress can be calculated
 * from the correct instants. A small manual-entry overlay lets the settings
 * screen add extra steps to a day.
 */

/** Inclusive range for a simulated day. */
export const SIMULATED_MIN_STEPS = 2400;
export const SIMULATED_MAX_STEPS = 12000;

/** Days of simulated history, including today. */
export const SIMULATED_HISTORY_DAYS = 7;

const SIMULATED_RANGE = SIMULATED_MAX_STEPS - SIMULATED_MIN_STEPS + 1;

/**
 * Local-time activity windows that make up one simulated day:
 * [startHour, endHour, share of the daily total].
 */
const ACTIVITY_WINDOWS = [
  [7.25, 8.5, 0.22],
  [11.75, 12.75, 0.2],
  [16.5, 18, 0.34],
  [19.25, 20.5, 0.24],
];

// Manual additions live for the app session only; they never touch Health
// Connect and are not persisted to the user's account.
let manualRecords = [];
let version = 0;
const listeners = new Set();

function notify() {
  version += 1;
  listeners.forEach((listener) => listener());
}

/** FNV-1a hash of the date string. */
function hashDate(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function isWithinHistory(date, today = toLocalDateString()) {
  for (let offset = 0; offset < SIMULATED_HISTORY_DAYS; offset += 1) {
    if (shiftDateString(today, -offset) === date) {
      return true;
    }
  }

  return false;
}

function localDateAt(date, hours) {
  const day = parseDateString(date);

  if (!day) {
    return null;
  }

  const minutes = Math.round(hours * 60);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
}

function plannedDaySteps(date) {
  return SIMULATED_MIN_STEPS + (hashDate(date) % SIMULATED_RANGE);
}

/**
 * One random-looking full-day step count per calendar date. Seeding by date
 * keeps the value stable across refetches, screens and app restarts.
 */
export function simulatedStepsForDate(date) {
  assertValidDateString(date);
  return isWithinHistory(date) ? plannedDaySteps(date) : 0;
}

/**
 * Timestamped records for one simulated day. Today is clipped to the current
 * instant so future activity is never counted. Manual additions are appended
 * as short records at their submission time.
 */
function recordsForDate(date, now = new Date()) {
  const planned = plannedDaySteps(date);
  const isToday = date === toLocalDateString(now);
  const records = [];
  let allocated = 0;

  ACTIVITY_WINDOWS.forEach(([startHour, endHour, share], index) => {
    const isLast = index === ACTIVITY_WINDOWS.length - 1;
    const windowSteps = isLast
      ? planned - allocated
      : Math.round(planned * share);
    allocated += windowSteps;

    const start = localDateAt(date, startHour);
    const end = localDateAt(date, endHour);

    if (!start || !end || end <= start) {
      return;
    }

    if (!isToday) {
      records.push({
        date,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        steps: windowSteps,
      });
      return;
    }

    if (now <= start) {
      return;
    }

    const clippedEnd = end < now ? end : now;
    const elapsed = (clippedEnd.getTime() - start.getTime()) / (end.getTime() - start.getTime());
    const steps = Math.round(windowSteps * Math.max(0, Math.min(1, elapsed)));

    if (steps > 0) {
      records.push({
        date,
        startTime: start.toISOString(),
        endTime: clippedEnd.toISOString(),
        steps,
      });
    }
  });

  manualRecords
    .filter((record) => record.date === date)
    .forEach((record) => records.push({ ...record }));

  return records;
}

function sumRecords(records) {
  return records.reduce((total, record) => total + record.steps, 0);
}

/** How many of a record's steps fall inside [rangeStart, rangeEnd). */
function overlapSteps(record, rangeStart, rangeEnd) {
  const recordStart = new Date(record.startTime).getTime();
  const recordEnd = new Date(record.endTime).getTime();
  const overlap =
    Math.min(recordEnd, rangeEnd) - Math.max(recordStart, rangeStart);

  if (overlap <= 0 || recordEnd <= recordStart) {
    return 0;
  }

  return record.steps * (overlap / (recordEnd - recordStart));
}

/** Mirrors `readDailySteps` so callers can swap the data source. */
export async function readSimulatedSteps(date) {
  assertValidDateString(date);

  if (!isWithinHistory(date)) {
    return { date, steps: null };
  }

  return { date, steps: sumRecords(recordsForDate(date)) };
}

/** Mirrors `readStepsBetween` for the seven-day simulated history. */
export async function readSimulatedStepsBetween(startTime, endTime) {
  const start = new Date(toIsoTimestamp(startTime));
  const end = new Date(toIsoTimestamp(endTime));

  if (end.getTime() <= start.getTime()) {
    throw new RangeError('End time must be after start time.');
  }

  const today = toLocalDateString();
  let total = 0;

  for (let offset = 0; offset < SIMULATED_HISTORY_DAYS; offset += 1) {
    const date = shiftDateString(today, -offset);
    recordsForDate(date).forEach((record) => {
      total += overlapSteps(record, start.getTime(), end.getTime());
    });
  }

  return {
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    steps: Math.round(total),
  };
}

/**
 * Adds steps to the simulated activity for the current day. Additions are
 * incremental: each call appends a record instead of replacing the day.
 */
export function addSimulatedSteps(amount, { now = new Date() } = {}) {
  const steps = Number(amount);

  if (!Number.isSafeInteger(steps) || steps <= 0) {
    throw new RangeError('Enter a positive whole number of steps.');
  }

  const submittedAt = now instanceof Date ? now : new Date(now);

  if (Number.isNaN(submittedAt.getTime())) {
    throw new RangeError('Expected a valid timestamp.');
  }

  const date = toLocalDateString(submittedAt);
  const endTime = submittedAt.toISOString();
  const startTime = new Date(submittedAt.getTime() - 1000).toISOString();

  manualRecords = [
    ...manualRecords,
    { date, startTime, endTime, steps },
  ];
  notify();

  // Report the day's total as of now, not as of the submitted instant, so a
  // back-dated addition still describes the whole simulated day.
  return { date, steps: sumRecords(recordsForDate(date)) };
}

/**
 * Absolute range covered by the seven-day simulated history: local midnight
 * on the oldest simulated day through now.
 */
export function simulatedHistoryRange(now = new Date()) {
  const current = now instanceof Date ? now : new Date(now);

  if (Number.isNaN(current.getTime())) {
    throw new RangeError('Expected a valid timestamp.');
  }

  const today = toLocalDateString(current);
  const oldest = shiftDateString(today, -(SIMULATED_HISTORY_DAYS - 1));
  const start = parseDateString(oldest);

  return {
    startTime: start.toISOString(),
    endTime: current.toISOString(),
  };
}

/** The seven-day window, today first, with manual additions included. */
export function getSimulatedWeek(today = toLocalDateString()) {
  const days = [];

  for (let offset = 0; offset < SIMULATED_HISTORY_DAYS; offset += 1) {
    const date = shiftDateString(today, -offset);
    days.push({ date, steps: sumRecords(recordsForDate(date)) });
  }

  return days;
}

export function subscribeSimulatedSteps(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSimulationVersion() {
  return version;
}

/** Clears manual additions (used by verification scripts and tests). */
export function resetSimulatedSteps() {
  if (manualRecords.length === 0) {
    return;
  }

  manualRecords = [];
  notify();
}
