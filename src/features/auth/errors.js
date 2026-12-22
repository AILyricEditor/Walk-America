/** Recommended Supabase email OTP lifetime; see supabase/AUTH_SETUP.md. */
export const OTP_EXPIRY_MS = 10 * 60 * 1000;

const CODE_MISMATCH_MESSAGE =
  'That code does not match, please try again.';
const CODE_EXPIRED_MESSAGE =
  'That code has expired. Request a new code and try again.';

/**
 * Turns Supabase auth errors into clear, user-facing copy.
 *
 * Supabase reports a wrong OTP and an expired OTP with the same
 * "Token has expired or is invalid" error, so OTP callers can pass
 * `codeExpired: false` when the code is still inside its lifetime to get the
 * more accurate mismatch message.
 *
 * Recovery callers should still show their own generic "if an account exists"
 * message; this helper is for codes the user has already submitted.
 */
export function getAuthErrorMessage(
  error,
  fallback = 'Something went wrong. Please try again.',
  { codeExpired } = {},
) {
  const message = error?.message ?? '';
  const code = error?.code ?? '';
  const lower = message.toLowerCase();
  const mentionsOtp =
    lower.includes('token') ||
    lower.includes('otp') ||
    lower.includes('code');
  const otpExpired =
    code === 'otp_expired' || (lower.includes('expired') && mentionsOtp);

  if (
    code === 'invalid_credentials' ||
    lower.includes('invalid login credentials')
  ) {
    return 'Email or password is incorrect.';
  }

  if (lower.includes('email not confirmed')) {
    return 'Verify your email before signing in.';
  }

  if (
    lower.includes('already registered') ||
    lower.includes('already exists') ||
    lower.includes('user already')
  ) {
    return 'An account with this email already exists. Sign in instead.';
  }

  if (otpExpired) {
    return codeExpired === false
      ? CODE_MISMATCH_MESSAGE
      : CODE_EXPIRED_MESSAGE;
  }

  if (lower.includes('expired')) {
    return CODE_EXPIRED_MESSAGE;
  }

  if (lower.includes('invalid') && mentionsOtp) {
    return CODE_MISMATCH_MESSAGE;
  }

  if (
    lower.includes('rate limit') ||
    lower.includes('too many') ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit'
  ) {
    return 'Too many attempts. Wait a moment before trying again.';
  }

  if (lower.includes('password should be')) {
    return 'Choose a stronger password.';
  }

  if (
    lower.includes('network') ||
    lower.includes('fetch') ||
    lower.includes('failed to fetch')
  ) {
    return 'Could not reach the server. Check your connection and try again.';
  }

  return message || fallback;
}
