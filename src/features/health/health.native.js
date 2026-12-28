import HealthConnect from '../../../modules/health-connect';
import {
  assertValidDateString,
  normalizeDistanceMeters,
  normalizeStepCount,
  toIsoTimestamp,
} from './validation';

const AVAILABILITY_MESSAGES = {
  unsupported_android_version: 'Health Connect requires Android 9 or newer.',
  health_connect_not_installed:
    'Health Connect is not installed. Install it from Google Play to continue.',
  health_connect_update_required: 'Update Health Connect to continue.',
  unknown: 'Health Connect is not available on this device.',
};

export async function isAvailable() {
  const status = await HealthConnect.isAvailable();
  const available = status === 'available';

  return {
    available,
    reason: available ? null : status,
    message: available
      ? null
      : AVAILABILITY_MESSAGES[status] ?? AVAILABILITY_MESSAGES.unknown,
  };
}

export async function getPermissionStatus() {
  const granted = await HealthConnect.getPermissionStatus();
  return { granted };
}

/** Returns independent Steps/History permission and feature status. */
export async function getPermissionDetails() {
  if (typeof HealthConnect.getPermissionDetails === 'function') {
    const details = await HealthConnect.getPermissionDetails();
    return {
      stepsGranted: Boolean(details?.stepsGranted),
      historyGranted: Boolean(details?.historyGranted),
      historyAvailable: Boolean(details?.historyAvailable),
    };
  }

  // Older native builds only exposed the combined/steps permission.
  const status = await getPermissionStatus();
  return {
    stepsGranted: Boolean(status.granted),
    historyGranted: false,
    historyAvailable: false,
  };
}

export async function requestStepsPermission() {
  const granted = await HealthConnect.requestStepsPermission();
  return { granted: Boolean(granted) };
}

/**
 * Requests READ_HEALTH_DATA_HISTORY separately. Only call after the user
 * explicitly asks to restore missing historical steps.
 */
export async function requestHistoryPermission() {
  if (typeof HealthConnect.requestHistoryPermission !== 'function') {
    throw new Error(
      'History permission requires the latest app build. Please update the app.',
    );
  }

  const granted = await HealthConnect.requestHistoryPermission();
  return { granted: Boolean(granted) };
}

/**
 * Opens Health Connect's permission settings, falling back to the app's
 * Android settings page. Returns which screen was opened.
 */
export async function openHealthConnectSettings() {
  return HealthConnect.openSettings();
}

export async function readDailySteps(date) {
  assertValidDateString(date);

  const result = await HealthConnect.readDailySteps(date);

  return {
    date: result.date,
    steps: normalizeStepCount(result.steps),
  };
}

/**
 * Daily step totals for an inclusive local-date range, oldest first — the
 * step history. The native module aggregates the whole range in one call;
 * builds without that reader fall back to one `readDailySteps` per day.
 */
export async function readDailyStepHistory(startDate, endDate) {
  assertValidDateString(startDate);
  assertValidDateString(endDate);

  if (startDate > endDate) {
    throw new RangeError('Start date must not be after end date.');
  }

  if (typeof HealthConnect.readStepHistory === 'function') {
    const result = await HealthConnect.readStepHistory(startDate, endDate);

    return result.map((day) => ({
      date: day.date,
      steps: normalizeStepCount(day.steps),
    }));
  }

  const days = [];
  let date = startDate;

  // Per-day fallback for older native builds: walk the range one calendar
  // day at a time using the same toLocalDateString-based arithmetic as the
  // JS history callers.
  const cursor = new Date(`${startDate}T00:00:00`);
  const last = new Date(`${endDate}T00:00:00`);

  while (cursor.getTime() <= last.getTime()) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, '0');
    const day = String(cursor.getDate()).padStart(2, '0');
    date = `${year}-${month}-${day}`;
    days.push(await readDailySteps(date));
    cursor.setDate(cursor.getDate() + 1);
  }

  return days;
}

/**
 * Steps aggregated by Health Connect between two absolute instants.
 * The range is inclusive of `startTime` and runs through `endTime`.
 */
export async function readStepsBetween(startTime, endTime) {
  const start = toIsoTimestamp(startTime);
  const end = toIsoTimestamp(endTime);

  if (new Date(end).getTime() <= new Date(start).getTime()) {
    throw new RangeError('End time must be after start time.');
  }

  const result = await HealthConnect.readStepsBetween(start, end);

  return {
    startTime: result.startTime,
    endTime: result.endTime,
    steps: normalizeStepCount(result.steps),
  };
}

/**
 * Distance aggregated by Health Connect between two absolute instants.
 *
 * Distance is an optional enhancement: when the installed native module does
 * not expose a distance reader, this returns null so callers fall back to the
 * existing step-to-distance conversion. No new permission is requested here.
 */
export async function readDistanceBetween(startTime, endTime) {
  const start = toIsoTimestamp(startTime);
  const end = toIsoTimestamp(endTime);

  if (new Date(end).getTime() <= new Date(start).getTime()) {
    throw new RangeError('End time must be after start time.');
  }

  if (typeof HealthConnect.readDistanceBetween !== 'function') {
    return null;
  }

  const result = await HealthConnect.readDistanceBetween(start, end);

  return {
    startTime: result.startTime,
    endTime: result.endTime,
    meters: normalizeDistanceMeters(result.meters),
  };
}
