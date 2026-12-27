const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Parses an app date value. YYYY-MM-DD strings are treated as local calendar
 * days (not UTC midnight), while timestamps and Date objects keep their
 * instant.
 */
export function toDate(value) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

    if (match) {
      const date = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
      );
      return Number.isNaN(date.getTime()) ? null : date;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * The one date format used across the app: "Dec 22, 2026".
 * Pass `{ year: false }` for tight spaces: "Dec 22".
 */
export function formatDate(value, { year = true } = {}) {
  const date = toDate(value);

  if (!date) {
    return null;
  }

  const label = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return year ? `${label}, ${date.getFullYear()}` : label;
}

/** Same date format, plus the device's localized time. */
export function formatDateTime(value) {
  const date = toDate(value);

  if (!date) {
    return null;
  }

  const time = date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  return `${formatDate(date)}, ${time}`;
}
