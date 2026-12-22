import { useEffect, useRef } from 'react';

import { findCompletableJourney } from './journeyProgress';
import { useCompleteActiveRoute } from './useActiveRoutes';

/**
 * Completes at most one journey per render pass once its Health Connect
 * progress reaches 100%. The database RPC is atomic, so a second device or a
 * repeated request cannot complete the same journey twice.
 */
export function useAutoCompleteJourneys({
  userId,
  journeys = [],
  progressById = {},
  enabled = true,
}) {
  const completionMutation = useCompleteActiveRoute(userId);
  const attemptedRef = useRef(new Set());
  const { isPending, mutate, variables, isError, error } = completionMutation;

  useEffect(() => {
    if (!enabled || !userId || isPending) {
      return;
    }

    const next = findCompletableJourney(
      journeys,
      progressById,
      attemptedRef.current,
    );

    if (!next) {
      return;
    }

    attemptedRef.current.add(next.id);
    mutate({
      id: next.id,
      finalDistanceMeters: progressById[next.id].distanceMeters,
    });
  }, [enabled, userId, journeys, progressById, isPending, mutate]);

  return {
    isCompleting: isPending,
    completingId: variables?.id ?? null,
    error: isError ? error : null,
  };
}
