import HealthConnect from '../../../modules/health-connect';
import { assertValidDateString, normalizeStepCount } from './validation';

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

export async function requestStepsPermission() {
  const granted = await HealthConnect.requestStepsPermission();
  return { granted };
}

export async function readDailySteps(date) {
  assertValidDateString(date);

  const result = await HealthConnect.readDailySteps(date);

  return {
    date: result.date,
    steps: normalizeStepCount(result.steps),
  };
}
