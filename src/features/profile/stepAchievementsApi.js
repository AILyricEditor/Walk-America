import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { TRIGGER_TYPES } from '../admin-import/achievementValidation';

/**
 * Step-achievement evaluation helpers (Phase 4).
 *
 * Reads `steps_reached` achievement definitions and awards qualifying ones via
 * the Phase 3 `award_achievement` RPC. The RPC is idempotent and scoped to the
 * authenticated user (auth.uid()).
 */

const STEP_ACHIEVEMENT_SELECT = 'id, trigger_amount';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }
  return supabase;
}

function normalizeStepThreshold(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  return amount;
}

/** Fetches achievement definitions that unlock at a lifetime step total. */
export async function fetchStepsReachedAchievements() {
  const client = requireClient();
  const { data, error } = await client
    .from('achievements')
    .select(STEP_ACHIEVEMENT_SELECT)
    .eq('trigger_type', TRIGGER_TYPES.STEPS_REACHED);

  if (error) {
    throw new Error(error?.message ?? 'Could not load step achievements.');
  }

  return (data ?? [])
    .map((row) => {
      const triggerAmount = normalizeStepThreshold(row?.trigger_amount);
      if (!row?.id || triggerAmount === null) {
        return null;
      }
      return { id: row.id, triggerAmount };
    })
    .filter(Boolean);
}

/**
 * Awards one achievement through the secure Phase 3 RPC.
 * Returns { achievementId, earnedAt, awarded }.
 */
export async function awardAchievement(achievementId) {
  const client = requireClient();
  const { data, error } = await client.rpc('award_achievement', {
    p_achievement_id: achievementId,
  });

  if (error) {
    throw new Error(error?.message ?? 'Could not award achievement.');
  }

  return {
    achievementId: data?.achievement_id ?? achievementId,
    earnedAt: data?.earned_at ?? null,
    awarded: Boolean(data?.awarded),
  };
}
