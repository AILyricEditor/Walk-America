const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a YYYY-MM-DD string as a local calendar date.
 * Returns null when the value is not a real date.
 */
export function parseDateString(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function assertValidDateString(value) {
  const date = parseDateString(value);

  if (!date) {
    throw new RangeError('Expected a valid date in YYYY-MM-DD format.');
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (date.getTime() > today.getTime()) {
    throw new RangeError('Date cannot be in the future.');
  }

  return value;
}

/**
 * Normalizes a Date or timestamp string to an ISO-8601 UTC instant.
 * Health Connect time ranges are absolute instants, not local calendar days.
 */
export function toIsoTimestamp(value) {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Expected a valid timestamp.');
  }

  return date.toISOString();
}

/** Formats a Date as YYYY-MM-DD using local calendar fields. */
export function toLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Local midnight for a Date or timestamp. Health Connect range reads use
 * absolute instants, and this keeps "today" aligned with the local calendar
 * day used by the daily step reads.
 */
export function startOfLocalDay(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Expected a valid date.');
  }

  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}


/** Offsets a YYYY-MM-DD date string by a number of calendar days. */
export function shiftDateString(value, days) {
  const date = parseDateString(value);

  if (!date) {
    throw new RangeError('Expected a valid date in YYYY-MM-DD format.');
  }

  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

/**
 * Keeps a missing aggregate as null instead of turning it into zero.
 */
export function normalizeStepCount(value) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error('Health Connect returned an invalid step count.');
  }

  return value;
}

/** Distance aggregates follow the same missing-is-not-zero rule as steps. */
export function normalizeDistanceMeters(value) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error('Health Connect returned an invalid distance.');
  }

  return value;
}
