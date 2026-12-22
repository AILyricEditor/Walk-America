const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value = '') {
  return value.trim().toLowerCase();
}

export function isValidEmail(value = '') {
  return EMAIL_PATTERN.test(normalizeEmail(value));
}

export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: value => value.length >= 8 },
];

export function getPasswordRuleResults(value = '') {
  return PASSWORD_RULES.map(rule => ({
    label: rule.label,
    valid: rule.test(value),
  }));
}

export function isStrongPassword(value = '') {
  return PASSWORD_RULES.every(rule => rule.test(value));
}

export function validateFullName(value = '') {
  const name = value.trim();

  if (!name) {
    return 'Enter a display name';
  }

  if (name.length < 2) {
    return 'Your name needs at least 2 characters.';
  }

  if (name.length > 80) {
    return 'Keep your name under 80 characters.';
  }

  return null;
}

export function validateEmail(value = '') {
  if (!value.trim()) {
    return 'Enter your email address.';
  }

  if (!isValidEmail(value)) {
    return 'Enter a valid email address.';
  }

  return null;
}

export function validatePassword(value = '') {
  if (!value) {
    return 'Enter a password.';
  }

  if (!isStrongPassword(value)) {
    return 'Your password must have at least 8 characters.';
  }

  return null;
}

export function validatePasswordConfirmation(password, confirmation) {
  if (!confirmation) {
    return 'Confirm your password.';
  }

  if (password !== confirmation) {
    return 'Passwords do not match.';
  }

  return null;
}

export function sanitizeOtp(value = '', length = 6) {
  return value.replace(/\D/g, '').slice(0, length);
}
