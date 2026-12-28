import { isSupabaseConfigured, supabase } from '../../lib/supabase';

/**
 * Player progression (Phase 1 backend foundation; no UI yet).
 *
 * Total EXP is never stored. The `sync_user_progression` RPC (migration
 * 0018) recomputes it server-side as SUM(exp_reward) over the signed-in
 * user's earned achievements, derives the level from the centrally stored
 * progression settings, persists `current_level`, and records history for
 * newly reached levels. This module mirrors that curve in JS only to
 * present progress numbers for a known total — the database remains the
 * source of truth for level and history.
 */

export const DEFAULT_PROGRESSION_SETTINGS = Object.freeze({
  baseExp: 250,
  expIncrease: 100,
});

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
    /progression|sync_user_progression|mark_user_level_seen|schema cache|function .* does not exist|does not exist/i.test(
      message,
    )
  ) {
    return new Error(
      'Player progression is not available yet. Make sure the progression migration (0018) has been run in the Supabase SQL Editor.',
    );
  }
  return new Error(message);
}

function normalizeSettings(baseExp, expIncrease) {
  const base = Number(baseExp);
  const increase = Number(expIncrease);
  return {
    baseExp:
      Number.isFinite(base) && base > 0 ? base : DEFAULT_PROGRESSION_SETTINGS.baseExp,
    expIncrease:
      Number.isFinite(increase) && increase >= 0
        ? increase
        : DEFAULT_PROGRESSION_SETTINGS.expIncrease,
  };
}

/**
 * Cumulative total EXP required to reach `level` under the configured
 * curve: (N-1)*base + increase*(N-1)*(N-2)/2. Unlimited levels.
 */
export function expRequiredForLevel(level, settings = DEFAULT_PROGRESSION_SETTINGS) {
  const { baseExp, expIncrease } = normalizeSettings(
    settings.baseExp,
    settings.expIncrease,
  );
  const n = Math.max(0, Math.floor(Number(level)) - 1) || 0;
  return n * baseExp + (expIncrease * n * (n - 1)) / 2;
}

/**
 * Derives level progress for a total EXP amount. Deterministic, no maximum
 * level, excess EXP carries over into the current level.
 */
export function calculateProgression(totalExp, settings = DEFAULT_PROGRESSION_SETTINGS) {
  const normalizedSettings = normalizeSettings(settings.baseExp, settings.expIncrease);
  const total = Math.max(0, Number(totalExp) || 0);

  let level = 1;
  while (total >= expRequiredForLevel(level + 1, normalizedSettings)) {
    level += 1;
  }

  const currentLevelFloor = expRequiredForLevel(level, normalizedSettings);
  const nextLevel = level + 1;
  const expRequiredForNextLevel = expRequiredForLevel(nextLevel, normalizedSettings);
  const expIntoCurrentLevel = total - currentLevelFloor;
  const expForCurrentLevel = expRequiredForNextLevel - currentLevelFloor;
  const progressPercent =
    expForCurrentLevel > 0
      ? Math.min(100, Math.max(0, (expIntoCurrentLevel / expForCurrentLevel) * 100))
      : 0;

  return {
    totalExp: total,
    computedLevel: level,
    nextLevel,
    expRequiredForNextLevel,
    expRemaining: Math.max(0, expRequiredForNextLevel - total),
    expIntoCurrentLevel: Math.max(0, expIntoCurrentLevel),
    expForCurrentLevel,
    progressPercent,
  };
}

function mapHistoryRow(row) {
  return {
    id: row.id,
    level: Number(row.level),
    reachedAt: row.reached_at ?? null,
    seenAt: row.seen_at ?? null,
  };
}

/**
 * Runs the server-side synchronization and returns the authoritative
 * progression state plus the user's level history.
 *
 * The RPC is idempotent and concurrency-safe, so refetching this query is
 * how progression stays in sync: on app initialization, after achievement
 * awards invalidate the query, and on foreground refresh.
 */
export async function fetchProgression(userId) {
  const client = requireClient();

  if (!userId) {
    throw new Error('You must be signed in to load progression.');
  }

  const { data: syncData, error: syncError } = await client.rpc(
    'sync_user_progression',
  );
  if (syncError) {
    throw friendlyError(syncError, 'Could not sync your progression.');
  }

  const { data: historyData, error: historyError } = await client
    .from('user_level_history')
    .select('id, level, reached_at, seen_at')
    .eq('user_id', userId)
    .order('level', { ascending: true });

  if (historyError) {
    throw friendlyError(historyError, 'Could not load your level history.');
  }

  const settings = normalizeSettings(
    syncData?.starting_exp_requirement,
    syncData?.exp_increase_per_level,
  );
  const totalExp = Math.max(0, Number(syncData?.total_exp) || 0);
  const calculated = calculateProgression(totalExp, settings);
  const levelHistory = (historyData ?? []).map(mapHistoryRow);

  return {
    totalExp,
    // Persisted level is authoritative (sync never decreases it).
    currentLevel: Math.max(
      1,
      Number(syncData?.current_level) || calculated.computedLevel,
    ),
    previousLevel: syncData?.previous_level == null
      ? null
      : Number(syncData.previous_level),
    newlyReachedLevels: Array.isArray(syncData?.newly_reached_levels)
      ? syncData.newly_reached_levels.map(Number)
      : [],
    computedLevel: calculated.computedLevel,
    nextLevel: calculated.nextLevel,
    expRequiredForNextLevel: calculated.expRequiredForNextLevel,
    expRemaining: calculated.expRemaining,
    expIntoCurrentLevel: calculated.expIntoCurrentLevel,
    expForCurrentLevel: calculated.expForCurrentLevel,
    progressPercent: calculated.progressPercent,
    settings,
    levelHistory,
    unseenLevelUps: levelHistory.filter((entry) => !entry.seenAt),
  };
}

/**
 * Acknowledges one level-up notification (sets its `seen_at`) through the
 * server-side RPC. Idempotent: already-seen levels return `marked: false`.
 */
export async function markUserLevelSeen(userId, level) {
  const client = requireClient();

  if (!userId || !Number.isFinite(Number(level))) {
    throw new Error('A level is required to acknowledge it.');
  }

  const { data, error } = await client.rpc('mark_user_level_seen', {
    p_level: Number(level),
  });

  if (error) {
    throw friendlyError(error, 'Could not acknowledge the level-up.');
  }

  return {
    level: Number(data?.level ?? level),
    seenAt: data?.seen_at ?? null,
    marked: Boolean(data?.marked),
  };
}
