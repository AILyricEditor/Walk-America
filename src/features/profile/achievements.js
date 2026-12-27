import { formatNumber } from '../analytics/stepHistory';
import { ACTIVE_ROUTE_STATUS } from '../active-routes/activeRouteMapping';
import { DAILY_STEP_GOAL, stepsToMiles } from '../health/walkingStats';
import { toLocalDateString } from '../health/validation';

/**
 * Achievements are derived from data the app already tracks: daily step
 * history, journey distance, saved routes and finished journeys. There is no
 * achievements table, so nothing is persisted and nothing is invented - a badge
 * only appears once the underlying statistic proves it was earned.
 *
 * Definitions that share a `group` are tiers of the same achievement; only the
 * highest earned tier is shown so the rail never repeats the same statistic.
 */
const DEFINITIONS = [
  {
    id: 'first-steps',
    group: 'start',
    icon: 'footsteps-outline',
    label: 'First Steps',
    rank: 10,
    earned: data => data.totalSteps > 0,
    detail: () => 'Your journey began',
    description: 'Your first tracked steps started the journey.',
  },
  {
    id: 'goal-day',
    group: 'goal',
    icon: 'flame-outline',
    label: '10K Club',
    rank: 20,
    earned: data => data.goalDays >= 1,
    detail: data =>
      `${formatNumber(data.goalDays)} goal ${data.goalDays === 1 ? 'day' : 'days'}`,
    description: 'You hit your daily step goal.',
  },
  {
    id: 'week-streak',
    group: 'streak',
    icon: 'flash-outline',
    label: 'On a Roll',
    rank: 30,
    earned: data => data.longestStreak >= 7,
    detail: data => `${data.longestStreak}-day best streak`,
    description: 'Seven goal days in a row.',
  },
  {
    id: 'route-explorer',
    group: 'routes',
    icon: 'bookmark-outline',
    label: 'Explorer',
    rank: 35,
    accent: 'highlight',
    earned: data => data.savedRoutes >= 1,
    detail: data =>
      `${data.savedRoutes} saved ${data.savedRoutes === 1 ? 'route' : 'routes'}`,
    description: 'You saved your first route.',
  },
  {
    id: 'century-walker',
    group: 'distance',
    icon: 'navigate-outline',
    label: 'Century Walker',
    rank: 40,
    earned: data => data.miles >= 100,
    detail: data => `${formatNumber(Math.floor(data.miles))} mi walked`,
    description: 'You walked 100 miles in total.',
  },
  {
    id: 'journey-complete',
    group: 'journey',
    icon: 'flag-outline',
    label: 'Journey Complete',
    rank: 50,
    accent: 'highlight',
    earned: data => data.completedJourneys >= 1,
    detail: data =>
      `${data.completedJourneys} ${
        data.completedJourneys === 1 ? 'journey' : 'journeys'
      } completed`,
    description: 'You finished a full journey route.',
  },
  {
    id: 'month-streak',
    group: 'streak',
    icon: 'bonfire-outline',
    label: 'Unstoppable',
    rank: 60,
    earned: data => data.longestStreak >= 30,
    detail: data => `${data.longestStreak}-day best streak`,
    description: 'Thirty goal days in a row.',
  },
  {
    id: 'five-hundred-miles',
    group: 'distance',
    icon: 'earth-outline',
    label: 'Globetrotter',
    rank: 70,
    earned: data => data.miles >= 500,
    detail: data => `${formatNumber(Math.floor(data.miles))} mi walked`,
    description: 'You walked 500 miles in total.',
  },
  {
    id: 'thousand-miles',
    group: 'distance',
    icon: 'trophy-outline',
    label: 'Road Legend',
    rank: 80,
    accent: 'highlight',
    earned: data => data.miles >= 1000,
    detail: data => `${formatNumber(Math.floor(data.miles))} mi walked`,
    description: 'You walked 1,000 miles in total.',
  },
];

/** Date of the first tracked day that matches `predicate`. */
function firstDayEarned(days, predicate) {
  const match = days.find(
    day => Number.isFinite(day?.steps) && predicate(day.steps),
  );
  return match?.date ?? null;
}

/**
 * Date the running goal-day streak first reached `length`, using the same
 * rules as computeLongestStreak: missing days neither count nor break a streak.
 */
function streakEarned(days, goal, length) {
  let streak = 0;

  for (const day of days) {
    if (!Number.isFinite(day?.steps)) {
      continue;
    }

    if (day.steps >= goal) {
      streak += 1;

      if (streak >= length) {
        return day.date;
      }
    } else {
      streak = 0;
    }
  }

  return null;
}

/** Date cumulative distance first reached `targetMiles`. */
function distanceEarned(days, targetMiles) {
  let steps = 0;

  for (const day of days) {
    if (!Number.isFinite(day?.steps)) {
      continue;
    }

    steps += day.steps;

    if (stepsToMiles(steps) >= targetMiles) {
      return day.date;
    }
  }

  return null;
}

/** Local calendar date of the earliest timestamp among `items`. */
function earliestEarned(items, getTimestamp) {
  let earliest = null;

  for (const item of items) {
    const value = getTimestamp(item);
    const time = value ? new Date(value).getTime() : NaN;

    if (!Number.isNaN(time) && (earliest === null || time < earliest)) {
      earliest = time;
    }
  }

  return earliest === null ? null : toLocalDateString(new Date(earliest));
}

/**
 * @param {object} data
 * @param {number} data.totalSteps - tracked steps in the history window.
 * @param {number} data.goalDays - days that reached the daily step goal.
 * @param {number} data.longestStreak - best run of goal days.
 * @param {number} data.miles - distance estimated from tracked steps.
 * @param {number} data.completedJourneys - completed active_routes rows.
 * @param {number} data.savedRoutes - saved_routes rows.
 * @param {Array<{date: string, steps: number|null}>} [data.days] - daily step
 *   history, oldest first, used to date step-based badges.
 * @param {Array<{createdAt?: string}>} [data.savedRouteItems] - saved routes,
 *   used to date the Explorer badge.
 * @param {Array<{status?: string, completedAt?: string, createdAt?: string}>}
 *   [data.finishedRoutes] - finished journeys, used to date Journey Complete.
 * @returns {Array<{id: string, icon: string, label: string, detail: string,
 *   description: string, earnedAt: string|null, accent: string}>}
 */
export function buildAchievements(data = {}) {
  const normalized = {
    totalSteps: 0,
    goalDays: 0,
    longestStreak: 0,
    miles: 0,
    completedJourneys: 0,
    savedRoutes: 0,
    ...data,
  };
  const days = Array.isArray(data.days) ? data.days : [];
  const savedRouteItems = Array.isArray(data.savedRouteItems)
    ? data.savedRouteItems
    : [];
  const completedRoutes = (Array.isArray(data.finishedRoutes)
    ? data.finishedRoutes
    : []
  ).filter(route => route?.status === ACTIVE_ROUTE_STATUS.COMPLETED);

  // When each badge crossed its threshold, derived from the underlying data.
  const earnedDates = {
    'first-steps': firstDayEarned(days, steps => steps > 0),
    'goal-day': firstDayEarned(days, steps => steps >= DAILY_STEP_GOAL),
    'week-streak': streakEarned(days, DAILY_STEP_GOAL, 7),
    'month-streak': streakEarned(days, DAILY_STEP_GOAL, 30),
    'century-walker': distanceEarned(days, 100),
    'five-hundred-miles': distanceEarned(days, 500),
    'thousand-miles': distanceEarned(days, 1000),
    'route-explorer': earliestEarned(savedRouteItems, route => route?.createdAt),
    'journey-complete': earliestEarned(
      completedRoutes,
      route => route?.completedAt ?? route?.createdAt,
    ),
  };

  const bestByGroup = new Map();

  DEFINITIONS.forEach(definition => {
    if (!definition.earned(normalized)) {
      return;
    }

    const current = bestByGroup.get(definition.group);

    if (!current || definition.rank > current.rank) {
      bestByGroup.set(definition.group, definition);
    }
  });

  return [...bestByGroup.values()]
    .sort((a, b) => b.rank - a.rank)
    .map(definition => ({
      id: definition.id,
      icon: definition.icon,
      label: definition.label,
      detail: definition.detail(normalized),
      description: definition.description,
      earnedAt: earnedDates[definition.id] ?? null,
      accent: definition.accent ?? 'primary',
    }));
}
