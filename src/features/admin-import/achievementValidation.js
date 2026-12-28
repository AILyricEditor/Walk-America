/**
 * Pure achievement trigger definitions and form validation, shared by the
 * creator page, the Import Map lists, and Node verification.
 */

export const TRIGGER_TYPES = {
  REACH_LANDMARK: 'reach_landmark',
  REACH_ANY_LANDMARK: 'reach_any_landmark',
  REACH_LANDMARK_CATEGORY: 'reach_landmark_category',
  REACH_LANDMARKS_COUNT: 'reach_landmarks_count',
  REACH_UNIQUE_LANDMARKS_COUNT: 'reach_unique_landmarks_count',
  VISIT_STATES_COUNT: 'visit_states_count',

  STEPS_REACHED: 'steps_reached',
  MILEAGE_REACHED: 'mileage_reached',
  DAILY_MILES: 'daily_miles',
  DAILY_STEPS: 'daily_steps',
  WEEKLY_MILES: 'weekly_miles',
  MONTHLY_MILES: 'monthly_miles',
  ROUTE_PERCENT: 'route_percent',

  STREAK_DAYS: 'streak_days',
  TOTAL_WALK_DAYS: 'total_walk_days',
  DAYS_IN_WEEK: 'days_in_week',
  DAYS_IN_MONTH: 'days_in_month',

  GOAL_MET: 'goal_met',
  GOALS_COMPLETED: 'goals_completed',

  ACHIEVEMENTS_EARNED: 'achievements_earned',
  EARN_EXP: 'earn_exp',

  ROUTES_COMPLETED: 'routes_completed',
  COMPLETE_ROUTE: 'complete_route',
};

export const TRIGGER_CATEGORIES = [
  { value: 'location', label: 'Location & exploration' },
  { value: 'distance', label: 'Distance & movement' },
  { value: 'consistency', label: 'Consistency & streaks' },
  { value: 'goals', label: 'Goals & challenges' },
  { value: 'collection', label: 'Achievement collection' },
  { value: 'routes', label: 'Routes' },
];

export const TRIGGER_DEFINITIONS = [
  // Location & exploration
  { category: 'location', value: TRIGGER_TYPES.REACH_LANDMARK, label: 'Reach landmark', field: 'landmark', description: 'Unlock when the walker reaches a specific landmark.' },
  { category: 'location', value: TRIGGER_TYPES.REACH_ANY_LANDMARK, label: 'Reach any landmark', field: 'none', description: 'Unlock when the walker reaches any landmark.' },
  { category: 'location', value: TRIGGER_TYPES.REACH_LANDMARKS_COUNT, label: 'Reach X landmarks', field: 'amount', integer: true, amountLabel: 'Number of landmarks', amountHint: 'How many landmarks must be reached', description: 'Unlock after reaching a number of landmarks.' },
  { category: 'location', value: TRIGGER_TYPES.REACH_UNIQUE_LANDMARKS_COUNT, label: 'Reach X unique landmarks', field: 'amount', integer: true, amountLabel: 'Number of unique landmarks', amountHint: 'How many unique landmarks must be reached', description: 'Unlock after reaching unique landmarks.' },
  { category: 'location', value: TRIGGER_TYPES.VISIT_STATES_COUNT, label: 'Visit X different states', field: 'amount', integer: true, amountLabel: 'Number of states', amountHint: 'How many different states must be visited', description: 'Unlock after visiting different states.' },

  // Distance & movement
  { category: 'distance', value: TRIGGER_TYPES.STEPS_REACHED, label: 'Total steps reached', field: 'amount', integer: true, amountLabel: 'Steps', amountHint: 'Required total number of steps', description: 'Unlock at a lifetime step total.' },
  { category: 'distance', value: TRIGGER_TYPES.MILEAGE_REACHED, label: 'Total mileage reached', field: 'amount', integer: false, amountLabel: 'Miles', amountHint: 'Required total distance in miles', description: 'Unlock at a total walking distance.' },
  { category: 'distance', value: TRIGGER_TYPES.DAILY_STEPS, label: 'Steps in one day', field: 'amount', integer: true, amountLabel: 'Steps', amountHint: 'Steps completed in a single day', description: 'Unlock for completing steps in one day.' },
  { category: 'distance', value: TRIGGER_TYPES.DAILY_MILES, label: 'Miles in one day', field: 'amount', integer: false, amountLabel: 'Miles', amountHint: 'Miles completed in a single day', description: 'Unlock for completing miles in one day.' },
  { category: 'distance', value: TRIGGER_TYPES.WEEKLY_MILES, label: 'Miles in one week', field: 'amount', integer: false, amountLabel: 'Miles', amountHint: 'Miles completed in one week', description: 'Unlock for completing miles in one week.' },
  { category: 'distance', value: TRIGGER_TYPES.MONTHLY_MILES, label: 'Miles in one month', field: 'amount', integer: false, amountLabel: 'Miles', amountHint: 'Miles completed in one month', description: 'Unlock for completing miles in one month.' },
  { category: 'distance', value: TRIGGER_TYPES.ROUTE_PERCENT, label: 'Reach X% of route', field: 'amount', integer: false, amountLabel: 'Percent', amountHint: 'Route completion percentage (1-100)', description: 'Unlock when a route reaches a percentage.' },

  // Consistency & streaks
  { category: 'consistency', value: TRIGGER_TYPES.STREAK_DAYS, label: 'Walk X consecutive days', field: 'amount', integer: true, amountLabel: 'Days', amountHint: 'Number of consecutive days', description: 'Unlock for a walking streak.' },
  { category: 'consistency', value: TRIGGER_TYPES.TOTAL_WALK_DAYS, label: 'Walk X days in total', field: 'amount', integer: true, amountLabel: 'Days', amountHint: 'Total number of walking days', description: 'Unlock after walking on many days.' },
  { category: 'consistency', value: TRIGGER_TYPES.DAYS_IN_WEEK, label: 'Walk X days in one week', field: 'amount', integer: true, amountLabel: 'Days', amountHint: 'Number of days in one week (1-7)', description: 'Unlock for walking days in a week.' },
  { category: 'consistency', value: TRIGGER_TYPES.DAYS_IN_MONTH, label: 'Walk X days in one month', field: 'amount', integer: true, amountLabel: 'Days', amountHint: 'Number of days in one month', description: 'Unlock for walking days in a month.' },

  // Goals & challenges
  { category: 'goals', value: TRIGGER_TYPES.GOAL_MET, label: 'Meet daily goal X times', field: 'amount', integer: true, amountLabel: 'Times', amountHint: 'How many times the goal must be met', description: 'Unlock after meeting a daily goal repeatedly.' },
  { category: 'goals', value: TRIGGER_TYPES.GOALS_COMPLETED, label: 'Complete X goals', field: 'amount', integer: true, amountLabel: 'Goals', amountHint: 'Number of goals to complete', description: 'Unlock after completing goals.' },

  // Achievement collection
  { category: 'collection', value: TRIGGER_TYPES.ACHIEVEMENTS_EARNED, label: 'Earn X achievements', field: 'amount', integer: true, amountLabel: 'Achievements', amountHint: 'How many achievements must be earned', description: 'Unlock after earning other achievements.' },
  { category: 'collection', value: TRIGGER_TYPES.EARN_EXP, label: 'Earn X EXP', field: 'amount', integer: true, amountLabel: 'EXP', amountHint: 'Amount of EXP to earn', description: 'Unlock after earning EXP.' },

  // Routes
  { category: 'routes', value: TRIGGER_TYPES.ROUTE_PERCENT, label: 'Reach X% of a route', field: 'amount', integer: false, amountLabel: 'Percent', amountHint: 'Route completion percentage (1-100)', description: 'Unlock when a route reaches a percentage.' },
  { category: 'routes', value: TRIGGER_TYPES.ROUTES_COMPLETED, label: 'Complete X routes', field: 'amount', integer: true, amountLabel: 'Routes', amountHint: 'Number of routes to complete', description: 'Unlock after completing routes.' },
];

// Back-compat: map of trigger type -> amount field config (used by existing UI bits)
export const TRIGGER_AMOUNT_FIELDS = Object.fromEntries(
  TRIGGER_DEFINITIONS.filter((d) => d.field === 'amount').map((d) => [
    d.value,
    { label: d.amountLabel, hint: d.amountHint, integer: d.integer },
  ])
);

export function getTriggerDefinition(type) {
  return TRIGGER_DEFINITIONS.find((d) => d.value === type) || null;
}

export function getTriggersForCategory(category) {
  return TRIGGER_DEFINITIONS.filter((d) => d.category === category);
}

export const AI_PROMPT_TEMPLATE =
  'Create a polished, collectible achievement badge for a walking adventure app. Design a distinctive emblem representing [ACHIEVEMENT NAME]. Use a bold, recognizable central illustration, clean silhouettes, rich colors, and a decorative badge border. The artwork should remain readable at small sizes on a mobile screen. Center the entire badge with generous padding. Use a transparent background. No text, letters, (numbers are allowed where necessary), watermark, or surrounding scenery.';

export function achievementAiPrompt(name) {
  const trimmed = String(name ?? '').trim();
  return trimmed
    ? AI_PROMPT_TEMPLATE.replace('[ACHIEVEMENT NAME]', trimmed)
    : AI_PROMPT_TEMPLATE;
}

function parseWholeNumber(value) {
  const text = String(value ?? '').trim();
  if (!text) {
    return { error: 'Enter a whole number.' };
  }
  if (!/^\d+$/.test(text)) {
    return { error: 'Enter a non-negative whole number (no decimals).' };
  }
  return { value: Number.parseInt(text, 10) };
}

function parsePositiveNumber(value, { integer }) {
  const text = String(value ?? '').trim();
  if (!text) {
    return { error: 'Enter an amount greater than zero.' };
  }
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { error: 'Enter an amount greater than zero.' };
  }
  if (integer && !Number.isInteger(parsed)) {
    return { error: 'Enter a whole number.' };
  }
  return { value: parsed };
}

/**
 * Validates creator form state.
 * values: { name, description, expReward (string), triggerType,
 *           triggerAmount (string), landmarkId }
 * Returns { errors, amount, name, description, expReward }
 */
export function validateAchievementForm(values) {
  const errors = {};
  const name = String(values?.name ?? '').trim();
  const description = String(values?.description ?? '').trim();

  if (!name) {
    errors.name = 'Give the achievement a name.';
  } else if (name.length > 120) {
    errors.name = 'Keep the name to 120 characters or fewer.';
  }

  if (!description) {
    errors.description = 'Add a short description.';
  } else if (description.length > 1000) {
    errors.description = 'Keep the description to 1000 characters or fewer.';
  }

  const exp = parseWholeNumber(values?.expReward);
  if (exp.error) {
    errors.expReward = exp.error;
  }

  const triggerType = values?.triggerType ?? '';
  let amount = null;
  const def = getTriggerDefinition(triggerType);

  if (!triggerType || !def) {
    errors.triggerType = 'Choose a trigger.';
  } else if (def.field === 'landmark') {
    if (!values?.landmarkId) {
      errors.landmarkId = 'Choose the landmark this achievement is for.';
    }
    amount = null;
  } else if (def.field === 'amount') {
    const parsed = parsePositiveNumber(values?.triggerAmount, { integer: def.integer });
    if (parsed.error) {
      errors.triggerAmount = parsed.error;
    } else {
      amount = parsed.value;
    }
  } else {
    amount = null;
  }

  return { errors, amount, name, description, expReward: exp.value ?? null };
}

/** One-line human-readable trigger. */
export function triggerSummary(achievement, landmarkName) {
  const type = achievement?.triggerType ?? achievement?.trigger_type;
  const amount = achievement?.triggerAmount ?? achievement?.trigger_amount;
  const num = Number(amount);
  const def = getTriggerDefinition(type);

  if (type === TRIGGER_TYPES.REACH_LANDMARK) {
    return landmarkName ? `Reach "${landmarkName}"` : 'Reach a landmark';
  }
  if (type === TRIGGER_TYPES.REACH_ANY_LANDMARK) return 'Reach any landmark';
  if (def?.field === 'amount') {
    if (amount == null || !Number.isFinite(num)) return def.label;
    const n = def.integer ? Math.round(num).toLocaleString() : String(num);
    // Friendly summaries for common types
    switch (type) {
      case TRIGGER_TYPES.STEPS_REACHED: return `${n} steps`;
      case TRIGGER_TYPES.MILEAGE_REACHED: return `${n} miles`;
      case TRIGGER_TYPES.DAILY_STEPS: return `${n} steps in one day`;
      case TRIGGER_TYPES.DAILY_MILES: return `${n} miles in one day`;
      case TRIGGER_TYPES.WEEKLY_MILES: return `${n} miles in one week`;
      case TRIGGER_TYPES.MONTHLY_MILES: return `${n} miles in one month`;
      case TRIGGER_TYPES.ROUTE_PERCENT: return `${n}% of route`;
      case TRIGGER_TYPES.STREAK_DAYS: return `${n}-day streak`;
      case TRIGGER_TYPES.TOTAL_WALK_DAYS: return `${n} walking days`;
      case TRIGGER_TYPES.DAYS_IN_WEEK: return `${n} days in one week`;
      case TRIGGER_TYPES.DAYS_IN_MONTH: return `${n} days in one month`;
      case TRIGGER_TYPES.GOAL_MET: return `Goal met ${n}x`;
      case TRIGGER_TYPES.GOALS_COMPLETED: return `${n} goals completed`;
      case TRIGGER_TYPES.ACHIEVEMENTS_EARNED: return `${n} achievements earned`;
      case TRIGGER_TYPES.EARN_EXP: return `${n} EXP earned`;
      case TRIGGER_TYPES.ROUTES_COMPLETED: return `${n} routes completed`;
      default: return `${def.label}: ${n}`;
    }
  }
  return def?.label || 'Trigger';
}
