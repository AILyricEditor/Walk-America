/**
 * Pure achievement trigger definitions and form validation, shared by the
 * creator page, the Import Map lists, and Node verification.
 *
 * Trigger types:
 * - reach_landmark:       landmarkId required, no amount.
 * - steps_reached:        integer amount > 0 (steps).
 * - mileage_reached:      decimal amount > 0 (miles).
 * - achievements_earned:  integer amount > 0 (count).
 * - goal_met:             integer amount > 0 (times).
 */

export const TRIGGER_TYPES = {
  REACH_LANDMARK: 'reach_landmark',
  STEPS_REACHED: 'steps_reached',
  MILEAGE_REACHED: 'mileage_reached',
  ACHIEVEMENTS_EARNED: 'achievements_earned',
  GOAL_MET: 'goal_met',
};

export const TRIGGER_AMOUNT_FIELDS = {
  [TRIGGER_TYPES.STEPS_REACHED]: {
    label: 'Amount',
    hint: 'Required number of steps',
    integer: true,
  },
  [TRIGGER_TYPES.MILEAGE_REACHED]: {
    label: 'Miles',
    hint: 'Required distance in miles',
    integer: false,
  },
  [TRIGGER_TYPES.ACHIEVEMENTS_EARNED]: {
    label: 'Number of achievements',
    hint: 'How many achievements the user must have earned',
    integer: true,
  },
  [TRIGGER_TYPES.GOAL_MET]: {
    label: 'Number of times',
    hint: 'How many times the user must meet their goal',
    integer: true,
  },
};

export const AI_PROMPT_TEMPLATE =
  'Create a polished, collectible achievement badge for a walking adventure app. Design a distinctive emblem representing [ACHIEVEMENT NAME]. Use a bold, recognizable central illustration, clean silhouettes, rich colors, and a decorative badge border. The artwork should remain readable at small sizes on a mobile screen. Center the entire badge with generous padding. Use a transparent background. No text, letters, numbers, watermark, or surrounding scenery.';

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
 * Returns { errors, amount } where amount is the parsed number to save
 * (null for reach_landmark, so stale values from other triggers never save).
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

  if (!triggerType) {
    errors.triggerType = 'Choose a trigger.';
  } else if (triggerType === TRIGGER_TYPES.REACH_LANDMARK) {
    if (!values?.landmarkId) {
      errors.landmarkId = 'Choose the landmark this achievement is for.';
    }
    amount = null;
  } else {
    const field = TRIGGER_AMOUNT_FIELDS[triggerType];
    if (field) {
      const parsed = parsePositiveNumber(values?.triggerAmount, field);
      if (parsed.error) {
        errors.triggerAmount = parsed.error;
      } else {
        amount = parsed.value;
      }
    } else {
      errors.triggerType = 'Choose a trigger.';
    }
  }

  return { errors, amount, name, description, expReward: exp.value ?? null };
}

/** One-line human-readable trigger, e.g. "Reach Plymouth Rock" / "25,000 steps". */
export function triggerSummary(achievement, landmarkName) {
  const amount = Number(achievement?.triggerAmount ?? achievement?.trigger_amount);
  switch (achievement?.triggerType ?? achievement?.trigger_type) {
    case TRIGGER_TYPES.REACH_LANDMARK:
      return landmarkName ? `Reach "${landmarkName}"` : 'Reach a landmark';
    case TRIGGER_TYPES.STEPS_REACHED:
      return amount ? `${amount.toLocaleString()} steps` : 'Steps reached';
    case TRIGGER_TYPES.MILEAGE_REACHED:
      return amount ? `${amount} miles` : 'Mileage reached';
    case TRIGGER_TYPES.ACHIEVEMENTS_EARNED:
      return amount ? `${amount} achievements earned` : 'Achievements earned';
    case TRIGGER_TYPES.GOAL_MET:
      return amount ? `Goal met ${amount}x` : 'Goal met';
    default:
      return 'Trigger';
  }
}
