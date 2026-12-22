import AsyncStorage from '@react-native-async-storage/async-storage';

import { isValidEmail, normalizeEmail } from './validation';

// Only non-secret auth state is stored locally. Passwords and OTP codes are
// never written to AsyncStorage.
const REMEMBERED_EMAIL_KEY = 'walk-america:auth:remembered-email';
const PENDING_VERIFICATION_KEY = 'walk-america:auth:pending-verification';

export async function getRememberedEmail() {
  try {
    const value = await AsyncStorage.getItem(REMEMBERED_EMAIL_KEY);
    return value && isValidEmail(value) ? value : '';
  } catch {
    return '';
  }
}

export async function rememberEmail(email) {
  const normalized = normalizeEmail(email);

  if (!isValidEmail(normalized)) {
    return;
  }

  try {
    await AsyncStorage.setItem(REMEMBERED_EMAIL_KEY, normalized);
  } catch {
    // Remembering the email is a convenience; failure must not block auth.
  }
}

export async function forgetRememberedEmail() {
  try {
    await AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export async function savePendingVerification({ email, name }) {
  const normalized = normalizeEmail(email);

  if (!isValidEmail(normalized)) {
    return;
  }

  try {
    await AsyncStorage.setItem(
      PENDING_VERIFICATION_KEY,
      JSON.stringify({
        email: normalized,
        name: name?.trim() || '',
        savedAt: new Date().toISOString(),
      }),
    );
  } catch {
    // The verification screen can still work from route params.
  }
}

export async function getPendingVerification() {
  try {
    const raw = await AsyncStorage.getItem(PENDING_VERIFICATION_KEY);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);

    if (!parsed?.email || !isValidEmail(parsed.email)) {
      return null;
    }

    return {
      email: normalizeEmail(parsed.email),
      name: typeof parsed.name === 'string' ? parsed.name : '',
      savedAt: parsed.savedAt ?? null,
    };
  } catch {
    return null;
  }
}

export async function clearPendingVerification() {
  try {
    await AsyncStorage.removeItem(PENDING_VERIFICATION_KEY);
  } catch {
    // Ignore storage failures.
  }
}
