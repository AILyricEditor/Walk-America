import { achievementImageUrl } from '../admin-import/achievementsApi';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

/**
 * Read-only earned-achievement collection (Phase 2).
 *
 * Ownership rows live in public.user_achievements (Phase 1 migration
 * 0011_user_achievements.sql). Each row is joined to the current
 * public.achievements definition so name/description/artwork/EXP always
 * reflect the latest admin-defined values. RLS restricts user_achievements
 * to the signed-in user's own rows.
 *
 * Popup acknowledgement is tracked in the database via `seen_at` (NULL until
 * the user dismisses the unlock popup), which keeps seen state in sync
 * across devices. This module never awards achievements.
 */

const EARNED_ACHIEVEMENTS_SELECT =
  'earned_at, seen_at, achievement:achievements(id, name, description, image_path, exp_reward)';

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
    /user_achievements|seen_at|achievements|relationship|schema cache|does not exist/i.test(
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
    imageUrl: achievementImageUrl(achievement.image_path),

    expReward: normalizeExpReward(achievement.exp_reward),
    earnedAt: row.earned_at ?? null,
    seenAt: row.seen_at ?? null,
  };
}

/**
 * Fetches the signed-in user's earned achievements and current total EXP.
 *
 * @returns {Promise<{ achievements: Array<{achievementId: string, name: string, description: string, imagePath: string|null, imageUrl: string|null, expReward: number, earnedAt: string|null, seenAt: string|null}>, totalExp: number }>}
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

/**
 * Marks one earned achievement as seen by setting `seen_at` to now.
 *
 * Scoped to the authenticated user and the specific achievement; RLS
 * additionally restricts the update to the user's own rows and the
 * `seen_at` column only (see migration 0017). Throws when the update fails
 * or matches no row, so callers can keep the popup queued instead of
 * silently losing the notification.
 *
 * @returns {Promise<{ achievementId: string, seenAt: string }>}
 */
export async function markAchievementSeen(userId, achievementId) {
  const client = requireClient();

  if (!userId || !achievementId) {
    throw new Error('An achievement id is required to mark it as seen.');
  }

  const seenAt = new Date().toISOString();
  const { data, error } = await client
    .from('user_achievements')
    .update({ seen_at: seenAt })
    .eq('user_id', userId)
    .eq('achievement_id', achievementId)
    .select('achievement_id, seen_at');

  if (error) {
    throw friendlyError(error, 'Could not mark the achievement as seen.');
  }

  const updated = (data ?? [])[0];
  if (!updated) {
    throw new Error(
      'Could not mark the achievement as seen. Please try again.',
    );
  }

  return { achievementId: updated.achievement_id, seenAt: updated.seen_at ?? seenAt };
}

