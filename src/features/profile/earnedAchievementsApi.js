import { isSupabaseConfigured, supabase } from '../../lib/supabase';

/**
 * Read-only earned-achievement collection (Phase 2).
 *
 * Ownership rows live in public.user_achievements (Phase 1 migration
 * 0011_user_achievements.sql). Each row is joined to the current
 * public.achievements definition so name/description/artwork/EXP always
 * reflect the latest admin-defined values. RLS restricts user_achievements
 * to the signed-in user's own rows; this module never accepts a user id for
 * filtering.
 */

const EARNED_ACHIEVEMENTS_SELECT =
  'earned_at, achievement:achievements(id, name, description, image_path, exp_reward)';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }
  return supabase;
}

function friendlyError(error, fallback) {
  const message = error?.message ?? fallback;
  if (
    /user_achievements|achievements|relationship|schema cache|does not exist/i.test(
      message,
    )
  ) {
    return new Error(
      'Achievement collection is not available yet. Make sure the achievement migrations have been run in the Supabase SQL Editor.',
    );
  }
  return new Error(message);
}

function normalizeExpReward(value) {
  const reward = Number(value);
  if (!Number.isFinite(reward) || reward < 0) {
    return 0;
  }
  return reward;
}

function mapEarnedAchievementRow(row) {
  const achievement = row?.achievement;
  if (!achievement?.id) {
    return null;
  }

  return {
    achievementId: achievement.id,
    name: achievement.name ?? '',
    description: achievement.description ?? '',
    imagePath: achievement.image_path ?? null,
    expReward: normalizeExpReward(achievement.exp_reward),
    earnedAt: row.earned_at ?? null,
  };
}

/**
 * Fetches the signed-in user's earned achievements and current total EXP.
 *
 * @returns {Promise<{ achievements: Array<{achievementId: string, name: string, description: string, imagePath: string|null, expReward: number, earnedAt: string|null}>, totalExp: number }>}
 */
export async function fetchEarnedAchievements() {
  const client = requireClient();
  const { data, error } = await client
    .from('user_achievements')
    .select(EARNED_ACHIEVEMENTS_SELECT)
    .order('earned_at', { ascending: false });

  if (error) {
    throw friendlyError(error, 'Could not load achievements.');
  }

  const achievements = (data ?? [])
    .map(mapEarnedAchievementRow)
    .filter(Boolean);

  const totalExp = achievements.reduce(
    (sum, achievement) => sum + achievement.expReward,
    0,
  );

  return { achievements, totalExp };
}

