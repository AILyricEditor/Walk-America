import { assertValidDateString, toIsoTimestamp } from './validation';

const UNSUPPORTED_REASON = 'unsupported_platform';
const UNSUPPORTED_MESSAGE = 'Health Connect is only available in the Android app.';

function unsupportedError() {
  const error = new Error(UNSUPPORTED_MESSAGE);
  error.code = 'ERR_HEALTH_CONNECT_UNSUPPORTED_PLATFORM';
  return error;
}

export async function isAvailable() {
  return {
    available: false,
    reason: UNSUPPORTED_REASON,
    message: UNSUPPORTED_MESSAGE,
  };
}

export async function getPermissionStatus() {
  throw unsupportedError();
}

export async function getPermissionDetails() {
  return {
    stepsGranted: false,
    historyGranted: false,
    historyAvailable: false,
  };
}

export async function requestStepsPermission() {
  throw unsupportedError();
}

export async function requestHistoryPermission() {
  throw unsupportedError();
}

export async function openHealthConnectSettings() {
  throw unsupportedError();
}

export async function readDailySteps(date) {
  assertValidDateString(date);
  throw unsupportedError();
}

export async function readDailyStepHistory(startDate, endDate) {
  assertValidDateString(startDate);
  assertValidDateString(endDate);

  if (startDate > endDate) {
    throw new RangeError('Start date must not be after end date.');
  }

  throw unsupportedError();
}

export async function readStepsBetween(startTime, endTime) {
  toIsoTimestamp(startTime);
  toIsoTimestamp(endTime);
  throw unsupportedError();
}

/**
 * Distance is an optional activity source. Platforms without Health Connect
 * simply report no distance so callers can fall back to steps.
 */
export async function readDistanceBetween(startTime, endTime) {
  toIsoTimestamp(startTime);
  toIsoTimestamp(endTime);
  return null;
}
