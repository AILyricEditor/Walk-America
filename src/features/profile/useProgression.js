import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchProgression, markUserLevelSeen } from './progressionApi';

export const progressionKeys = {
  all: ['progression'],
  detail: (userId) => [...progressionKeys.all, userId, 'detail'],
};

/**
 * The signed-in user's progression: total EXP (derived server-side from
 * earned achievements), persisted current level, next-level progress, level
 * history and unseen level-ups.
 *
 * Fetching this query runs the idempotent `sync_user_progression` RPC
 * first, so simply mounting/refetching it during authenticated app
 * initialization, after achievement awards invalidate it, or on foreground
 * refresh keeps the persisted level and history in sync — no polling.
 */
export function useProgression(userId) {
  return useQuery({
    queryKey: progressionKeys.detail(userId),
    queryFn: () => fetchProgression(userId),
    enabled: Boolean(userId),
  });
}

/**
 * Acknowledges a level-up notification and refreshes the progression query
 * so the record leaves `unseenLevelUps`. For Phase 2 UI consumption.
 */
export function useMarkUserLevelSeen(userId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (level) => markUserLevelSeen(userId, level),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: progressionKeys.detail(userId),
      });
    },
  });
}
