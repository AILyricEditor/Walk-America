import { supabase } from '../../lib/supabase';
import { normalizeEmail } from './validation';

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Authentication is unavailable until Supabase is configured.',
    );
  }

  return supabase;
}

/** Existing-account sign-in with email and password. */
export async function signInWithEmail({ email, password }) {
  const { data, error } = await requireClient().auth.signInWithPassword({
    email: normalizeEmail(email),
    password,
  });

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Creates an email/password account. The profile row is created by the
 * database trigger; the display name is collected during onboarding.
 */
export async function registerWithEmail({ email, password }) {
  const { data, error } = await requireClient().auth.signUp({
    email: normalizeEmail(email),
    password,
  });

  if (error) {
    throw error;
  }

  // Supabase obfuscates existing accounts by returning a user with no
  // identities instead of an error.
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    const existsError = new Error(
      'An account with this email already exists. Sign in instead.',
    );
    existsError.code = 'user_already_exists';
    throw existsError;
  }

  return data;
}

/** Confirms a signup with the six-digit email code. */
export async function verifySignupCode({ email, token }) {
  const { data, error } = await requireClient().auth.verifyOtp({
    email: normalizeEmail(email),
    token,
    type: 'signup',
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function resendSignupCode(email) {
  const { data, error } = await requireClient().auth.resend({
    type: 'signup',
    email: normalizeEmail(email),
  });

  if (error) {
    throw error;
  }

  return data;
}

/** Sends a recovery email. The template must include the numeric token. */
export async function requestRecoveryCode(email) {
  const { data, error } = await requireClient().auth.resetPasswordForEmail(
    normalizeEmail(email),
  );

  if (error) {
    throw error;
  }

  return data;
}

/** Verifies the recovery OTP and establishes a short-lived recovery session. */
export async function verifyRecoveryCode({ email, token }) {
  const { data, error } = await requireClient().auth.verifyOtp({
    email: normalizeEmail(email),
    token,
    type: 'recovery',
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function updatePassword(password, currentPassword) {
  const attributes = { password };

  // Only sent when the caller collected it; Supabase ignores it unless the
  // project requires the current password for secure password changes.
  if (currentPassword) {
    attributes.current_password = currentPassword;
  }

  const { data, error } = await requireClient().auth.updateUser(attributes);

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Starts Supabase's email-change process. Supabase sends confirmation
 * instructions to the new address (and to the current address when "Secure
 * email change" is enabled) before the address is replaced.
 */
export async function updateEmail(email) {
  const { data, error } = await requireClient().auth.updateUser({
    email: normalizeEmail(email),
  });

  if (error) {
    throw error;
  }

  return data;
}

/** Confirms a pending email change with the six-digit code from the email. */
export async function verifyEmailChange({ email, token }) {
  const { data, error } = await requireClient().auth.verifyOtp({
    email: normalizeEmail(email),
    token,
    type: 'email_change',
  });

  if (error) {
    throw error;
  }

  return data;
}

/** Resends the pending email-change confirmation. */
export async function resendEmailChange(email) {
  const { data, error } = await requireClient().auth.resend({
    type: 'email_change',
    email: normalizeEmail(email),
  });

  if (error) {
    throw error;
  }

  return data;
}

/** Revokes every session for the account, including this device. */
export async function signOutEverywhere() {
  const { error } = await requireClient().auth.signOut({ scope: 'global' });

  if (error) {
    throw error;
  }
}

export async function exchangeCodeForSession(code) {
  const { data, error } = await requireClient().auth.exchangeCodeForSession(code);

  if (error) {
    throw error;
  }

  return data;
}

export async function signOutOfSupabase() {
  if (!supabase) {
    return;
  }

  await supabase.auth.signOut();
}
