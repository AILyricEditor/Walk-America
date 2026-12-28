import { parseDateString, toIsoTimestamp, toLocalDateString } from './validation.js';

/**
 * Account-creation eligibility rules for Health Connect step data.
 *
 * - profiles.created_at is the universal cutoff (exact timestamp).
 * - No steps recorded before account creation may contribute.
 * - The account-creation local day is counted only from the exact
 *   creation instant onward (not from local midnight).
 * - Missing/unavailable data stays null; we never fabricate zeros.
 */

export function normalizeCreatedAt(createdAt) {
  if (!createdAt) {
    return null;
  }

  const value = typeof createdAt === 'string' ? createdAt : createdAt?.toISOString?.();
  if (!value) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

export function getCreatedAtLocalDate(createdAt) {
  const normalized = normalizeCreatedAt(createdAt);
  if (!normalized) {
    return null;
  }

  return toLocalDateString(new Date(normalized));
}

/** Earliest eligible instant for any step counting. */
export function getEligibilityStart(createdAt) {
  return normalizeCreatedAt(createdAt);
}

export function isDateBeforeCreation(dateString, createdAt) {
  const createdLocalDate = getCreatedAtLocalDate(createdAt);
  if (!createdLocalDate) {
    return false;
  }

  return dateString < createdLocalDate;
}

export function isDateCreationDay(dateString, createdAt) {
  const createdLocalDate = getCreatedAtLocalDate(createdAt);
  return Boolean(createdLocalDate) && dateString === createdLocalDate;
}

export function clampRangeToEligibility({ startTime, endTime }, createdAt) {
  const start = toIsoTimestamp(startTime);
  const end = toIsoTimestamp(endTime);
  const createdAtIso = normalizeCreatedAt(createdAt);

  const eligibleStart = createdAtIso && createdAtIso > start ? createdAtIso : start;

  if (new Date(end).getTime() <= new Date(eligibleStart).getTime()) {
    return null;
  }

  return { startTime: eligibleStart, endTime: end };
}

/**
 * Filters and clamps a YYYY-MM-DD range to the account-creation cutoff.
 * Returns { startDate, endDate, dates } or null when fully ineligible.
 */
export function clampDateRangeToEligibility(startDate, endDate, createdAt) {
  const start = parseDateString(startDate);
  const end = parseDateString(endDate);
  if (!start || !end) {
    throw new RangeError('Expected valid dates in YYYY-MM-DD format.');
  }

  let effectiveStart = startDate;
  const createdLocalDate = getCreatedAtLocalDate(createdAt);

  if (createdLocalDate && effectiveStart < createdLocalDate) {
    effectiveStart = createdLocalDate;
  }

  if (effectiveStart > endDate) {
    return null;
  }

  return { startDate: effectiveStart, endDate };
}

/**
 * Maps a daily history result to null for dates before account creation.
 * The creation day is flagged so callers can replace it with an exact
 * timestamp-bounded read.
 */
export function classifyHistoryDay(date, createdAt) {
  if (isDateBeforeCreation(date, createdAt)) {
    return { eligible: false, useExactRange: false };
  }

  if (isDateCreationDay(date, createdAt)) {
    return { eligible: true, useExactRange: true };
  }

  return { eligible: true, useExactRange: false };
}

export function endOfLocalDayIso(dateString) {
  const date = parseDateString(dateString);
  if (!date) {
    throw new RangeError('Expected a valid date in YYYY-MM-DD format.');
  }

  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return end.toISOString();
}

export function startOfLocalDayIso(dateString) {
  const date = parseDateString(dateString);
  if (!date) {
    throw new RangeError('Expected a valid date in YYYY-MM-DD format.');
  }

  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return start.toISOString();
}

