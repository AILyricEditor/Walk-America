import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../../providers/AuthProvider';
import { readEligibleStepsBetween } from './eligibleSteps';
import { normalizeCreatedAt } from './stepEligibility';
import { earnedAchievementsKeys, useEarnedAchievements } from '../profile/useEarnedAchievements';
import { progressionKeys } from '../profile/useProgression';
import {
  awardAchievement,
  fetchStepsReachedAchievements,
} from '../profile/stepAchievementsApi';

/**
 * Automatic `steps_reached` achievement evaluation.
 *
 * Reads a real Health Connect lifetime step total starting at the
 * profile creation timestamp (never before), compares it to
 * `steps_reached` achievement definitions, and awards qualifying
 * achievements through the secure RPC. Simulated steps are never used.
 */

const LIFETIME_STEPS_REFRESH_MS = 60 * 1000;

export const stepAchievementKeys = {
  all: ['step-achievements'],
  definitions: () => [...stepAchievementKeys.all, 'definitions', 'steps_reached'],
  lifetimeSteps: (userId, createdAt) => [
    ...stepAchievementKeys.all,
    userId,
    'lifetime-steps',
    createdAt ?? 'unknown',
  ],
};

async function readLifetimeSteps(createdAt) {
  const startTime = normalizeCreatedAt(createdAt);
  if (!startTime) {
    return null;
  }

  const result = await readEligibleStepsBetween(startTime, new Date().toISOString(), {
    createdAt,
  });
  return result?.steps ?? null;
}

export function useStepAchievementAwards({
  canReadRealSteps = false,
  createdAt = null,
} = {}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const attemptedIdsRef = useRef(new Set());
  const inFlightRef = useRef(false);

  const normalizedCreatedAt = normalizeCreatedAt(createdAt);
  const enabled = Boolean(userId) && canReadRealSteps && Boolean(normalizedCreatedAt);

  const lifetimeStepsQuery = useQuery({
    queryKey: stepAchievementKeys.lifetimeSteps(userId, normalizedCreatedAt),
    queryFn: () => readLifetimeSteps(normalizedCreatedAt),
    enabled,
    retry: false,
    refetchInterval: enabled ? LIFETIME_STEPS_REFRESH_MS : false,
    staleTime: 30 * 1000,
  });

  const definitionsQuery = useQuery({
    queryKey: stepAchievementKeys.definitions(),
    queryFn: fetchStepsReachedAchievements,
    enabled,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const earnedQuery = useEarnedAchievements(enabled ? userId : null);

  const lifetimeSteps = lifetimeStepsQuery.data;
  const definitions = definitionsQuery.data;
  const earnedAchievements = earnedQuery.data?.achievements;

  useEffect(() => {
    if (!enabled || inFlightRef.current) {
      return;
    }

    if (!Number.isFinite(lifetimeSteps) || lifetimeSteps < 0) {
      return;
    }

    if (!Array.isArray(definitions) || !Array.isArray(earnedAchievements)) {
      return;
    }

    const ownedIds = new Set(
      earnedAchievements
        .map((achievement) => achievement?.achievementId)
        .filter(Boolean),
    );

    const qualifying = definitions.filter((achievement) => {
      if (!achievement?.id || !Number.isFinite(achievement.triggerAmount)) {
        return false;
      }
      if (lifetimeSteps < achievement.triggerAmount) {
        return false;
      }
      if (ownedIds.has(achievement.id)) {
        return false;
      }
      if (attemptedIdsRef.current.has(achievement.id)) {
        return false;
      }
      return true;
    });

    if (qualifying.length === 0) {
      return;
    }

    let cancelled = false;
    inFlightRef.current = true;

    (async () => {
      let awardedAny = false;

      for (const achievement of qualifying) {
        if (cancelled) {
          break;
        }

        try {
          const result = await awardAchievement(achievement.id);
          attemptedIdsRef.current.add(achievement.id);
          if (result?.awarded) {
            awardedAny = true;
          }
        } catch (error) {
          // Do not block walking stats; allow a later retry for this id.
          console.warn('[achievements] step award failed', {
            achievementId: achievement.id,
            message: error?.message ?? String(error),
          });
        }
      }

      if (!cancelled && awardedAny) {
        queryClient.invalidateQueries({
          queryKey: earnedAchievementsKeys.all,
        });
        // New EXP may change the player's level; refetching progression
        // runs the server-side sync for the updated total.
        queryClient.invalidateQueries({
          queryKey: progressionKeys.all,
        });
      }
    })()
      .catch((error) => {
        console.warn('[achievements] step evaluation failed', {
          message: error?.message ?? String(error),
        });
      })
      .finally(() => {
        inFlightRef.current = false;
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, lifetimeSteps, definitions, earnedAchievements, queryClient]);
}
