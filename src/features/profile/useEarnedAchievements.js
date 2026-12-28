import { useQuery } from '@tanstack/react-query';

import { fetchEarnedAchievements } from './earnedAchievementsApi';

export const earnedAchievementsKeys = {
  all: ['earned-achievements'],
  list: (userId) => [...earnedAchievementsKeys.all, userId, 'list'],
};

/**
 * Read-only collection of the signed-in user's earned achievements plus
 * dynamically calculated total EXP.
 *
 * The query is keyed by user id for cache isolation, but the fetch itself
 * relies on Supabase auth/RLS and never passes a user id as a filter.
 */
export function useEarnedAchievements(userId, { refetchInterval } = {}) {
  return useQuery({
    queryKey: earnedAchievementsKeys.list(userId),
    queryFn: fetchEarnedAchievements,
    enabled: Boolean(userId),
    ...(refetchInterval ? { refetchInterval } : null),
  });
}
