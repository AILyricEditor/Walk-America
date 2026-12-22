import { parseDateString, shiftDateString, toLocalDateString } from '../health/validation';

/**
 * Helpers for turning Health Connect daily step totals into the values used by
 * the Analytics screen. A day with `steps: null` means Health Connect had no
 * data for that day, which is different from a day with zero steps.
 */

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

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Number of days in the Analytics history window (53 week columns). */
export const HISTORY_DAYS = 365;

export const DAY_STATUS = {
  ACHIEVED: 'achieved',
  MISSED: 'missed',
  MISSING: 'missing',
};

/** Formats an integer with thousands separators. */
export function formatNumber(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '--';
  }

  return Math.round(Number(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Formats YYYY-MM-DD as "Fri, Dec 12, 2026". */
export function formatDayLabel(value) {
  const date = parseDateString(value);

  if (!date) {
    return value;
  }

  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** Formats a YYYY-MM key as a three-letter month name. */
export function formatMonthLabel(monthKey) {
  const month = Number(String(monthKey).split('-')[1]);

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return '';
  }

  return MONTHS[month - 1];
}

/** Classifies one day against the daily step goal. */
export function getDayStatus(day, goal) {
  if (!day || day.steps === null || day.steps === undefined) {
    return DAY_STATUS.MISSING;
  }

  return day.steps >= goal ? DAY_STATUS.ACHIEVED : DAY_STATUS.MISSED;
}

/** Fraction of the daily goal completed, or null when the day has no data. */
export function getCompletionRate(day, goal) {
  if (!day || day.steps === null || day.steps === undefined || !goal) {
    return null;
  }

  return day.steps / goal;
}

/** Rounded completion percentage, or null when the day has no data. */
export function getCompletionPercent(day, goal) {
  const rate = getCompletionRate(day, goal);
  // Floor so a day just below the goal never displays as 100%.
  return rate === null ? null : Math.floor(rate * 100);
}

/** Turns consecutive day records into Sunday-first week columns. */
export function buildWeekColumns(days) {
  if (!days.length) {
    return [];
  }

  const firstDate = parseDateString(days[0].date);

  if (!firstDate) {
    return [];
  }

  const columns = [];
  let column = new Array(firstDate.getDay()).fill(null);

  days.forEach((day) => {
    column.push(day);

    if (column.length === 7) {
      columns.push(column);
      column = [];
    }
  });

  if (column.length) {
    while (column.length < 7) {
      column.push(null);
    }
    columns.push(column);
  }

  return columns;
}

/** Groups week columns into month label segments of matching width. */
export function buildMonthSegments(columns) {
  const segments = [];

  columns.forEach((column, index) => {
    const firstOfMonth = column.find((day) => day && day.date.endsWith('-01'));
    const firstDay = column.find(Boolean);
    const monthKey = firstOfMonth
      ? firstOfMonth.date.slice(0, 7)
      : firstDay?.date.slice(0, 7);

    if (!monthKey) {
      return;
    }

    const previous = segments[segments.length - 1];

    if (previous && previous.month === monthKey) {
      previous.weeks += 1;
    } else {
      segments.push({ month: monthKey, start: index, weeks: 1 });
    }
  });

  return segments;
}

/**
 * Current streak of goal-achieving days, walking backwards from today.
 *
 * - Today is skipped when it is below the goal because it is still in progress.
 * - Days without Health Connect data are skipped without counting as a success
 *   or as a failure, so missing data never breaks a streak.
 */
export function computeCurrentStreak(days, goal, today) {
  const byDate = new Map(days.map((day) => [day.date, day]));
  let streak = 0;
  let date = today;
  let isToday = true;

  for (let index = 0; index < days.length; index += 1) {
    const day = byDate.get(date);

    if (!day) {
      break;
    }

    if (day.steps === null || day.steps === undefined) {
      // No evidence either way: keep looking at older days.
    } else if (day.steps >= goal) {
      streak += 1;
    } else if (isToday) {
      // Today's steps can still grow, so keep yesterday's streak alive.
    } else {
      break;
    }

    isToday = false;
    date = shiftDateString(date, -1);
  }

  return streak;
}

/**
 * Summary metrics for the Analytics hero card.
 *
 * Achievement percentage uses only days that have Health Connect data, so a
 * day with no data is never counted as a failed goal.
 */
export function summarizeHistory(days, goal, today) {
  const tracked = days.filter((day) => day.steps !== null && day.steps !== undefined);
  const successful = tracked.filter((day) => day.steps >= goal);
  const achievementRate = tracked.length ? successful.length / tracked.length : null;
  const streak = computeCurrentStreak(days, goal, today);

  return {
    trackedDays: tracked.length,
    successfulDays: successful.length,
    achievementRate,
    streak: tracked.length ? streak : null,
  };
}

/** Step value for a day, or null when Health Connect has no data. */
export function getStepValue(day) {
  return day && day.steps !== null && day.steps !== undefined ? day.steps : null;
}

/** Sum of steps across days; missing days contribute nothing. */
export function sumSteps(days = []) {
  return days.reduce((total, day) => total + (getStepValue(day) ?? 0), 0);
}

function groupDays(days, keyForDate) {
  const groups = [];

  days.forEach((day) => {
    const date = parseDateString(day.date);

    if (!date) {
      return;
    }

    const key = keyForDate(date);
    const last = groups[groups.length - 1];

    if (last && last.key === key) {
      last.days.push(day);
    } else {
      groups.push({ key, days: [day] });
    }
  });

  return groups.map((group) => ({
    ...group,
    steps: sumSteps(group.days),
    trackedDays: group.days.filter((day) => getStepValue(day) !== null).length,
  }));
}

/** Groups consecutive days into Sunday-first weeks, oldest first. */
export function groupDaysByWeek(days = []) {
  return groupDays(days, (date) => {
    const start = new Date(date);
    start.setDate(date.getDate() - date.getDay());
    return toLocalDateString(start);
  });
}

/** Groups consecutive days into calendar months (YYYY-MM), oldest first. */
export function groupDaysByMonth(days = []) {
  return groupDays(days, (date) => toLocalDateString(date).slice(0, 7));
}

/** Longest run of goal-achieving days; missing days do not break a run. */
export function computeLongestStreak(days, goal) {
  let longest = 0;
  let current = 0;

  days.forEach((day) => {
    const steps = getStepValue(day);

    if (steps === null) {
      return;
    }

    if (steps >= goal) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  });

  return longest;
}

/** Aggregates used by the milestone cards. */
export function summarizeMilestones(days, goal) {
  const tracked = days.filter((day) => getStepValue(day) !== null);
  const totalSteps = sumSteps(tracked);
  const goalDays = tracked.filter((day) => day.steps >= goal).length;
  const bestDay = tracked.reduce(
    (best, day) => (!best || day.steps > best.steps ? day : best),
    null,
  );

  return {
    trackedDays: tracked.length,
    totalSteps,
    goalDays,
    averageSteps: tracked.length ? Math.round(totalSteps / tracked.length) : null,
    longestStreak: computeLongestStreak(days, goal),
    bestDay,
  };
}
