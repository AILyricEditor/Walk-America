import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { AchievementUnlockDialog } from './AchievementUnlockDialog';
import {
  readPresentedAchievementIds,
  writePresentedAchievementIds,
} from './presentedAchievementsStorage';
import { useEarnedAchievements } from './useEarnedAchievements';

/**
 * Global achievement-unlock presentation (Phase 5).
 *
 * Detection reuses the existing earned-achievements React Query — the same
 * `user_achievements` join the profile collection reads — so this layer only
 * presents awards the backend already granted; it never awards anything.
 * There is no Realtime infrastructure (and `user_achievements` is not in the
 * realtime publication), so the query polls on an interval and refetches
 * when the app returns to the foreground. Awards made in-app through the
 * existing RPC flow invalidate this same query, which surfaces their popup
 * immediately.
 *
 * Duplicate prevention is local and per-user (AsyncStorage): an achievement
 * id is recorded as presented only when its popup is dismissed. The first
 * time this feature runs for a user, every already-earned achievement is
 * recorded as presented without a popup (baseline), so history is never
 * replayed on initial load or after a restart.
 */

const UNLOCK_POLL_INTERVAL_MS = 15 * 1000;

/** Newly earned achievements not yet presented or queued, oldest first. */
export function findUnpresentedAchievements(achievements, presentedIds, handledIds) {
  const presented = new Set(presentedIds ?? []);
  const handled = handledIds instanceof Set ? handledIds : new Set(handledIds ?? []);

  return (achievements ?? [])
    .filter(
      (achievement) =>
        achievement?.achievementId &&
        !presented.has(achievement.achievementId) &&
        !handled.has(achievement.achievementId),
    )
    .sort((a, b) => String(a.earnedAt ?? '').localeCompare(String(b.earnedAt ?? '')));
}

export function AchievementUnlockProvider({ children }) {
  const { user, isOnboarded, refreshProfile } = useAuth();
  const userId = user?.id ?? null;

  const earnedQuery = useEarnedAchievements(userId, {
    refetchInterval: UNLOCK_POLL_INTERVAL_MS,
  });
  const earnedAchievements = earnedQuery.data?.achievements;

  // null = presented record still loading for the active user (or signed out).
  const [presentedIds, setPresentedIds] = useState(null);
  const [queue, setQueue] = useState([]);
  const presentedForRef = useRef(null);
  const baselinePendingRef = useRef(false);
  const dismissingIdRef = useRef(null);
  const handledIdsRef = useRef(new Set());

  // Load this user's presented record; reset all presentation state on any
  // user change so one account's queue can never leak into another's.
  useEffect(() => {
    presentedForRef.current = null;
    baselinePendingRef.current = false;
    dismissingIdRef.current = null;
    handledIdsRef.current = new Set();
    setPresentedIds(null);
    setQueue([]);

    if (!userId) {
      return undefined;
    }

    let cancelled = false;

    readPresentedAchievementIds(userId)
      .then((storedIds) => {
        if (cancelled) {
          return;
        }
        presentedForRef.current = userId;
        // null (no record yet) means uninitialized: the first earned list
        // becomes the baseline rather than a burst of popups.
        baselinePendingRef.current = storedIds === null;
        setPresentedIds(storedIds ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          presentedForRef.current = userId;
          baselinePendingRef.current = true;
          setPresentedIds([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Refetch on foreground so awards granted elsewhere surface promptly.
  const refetchEarned = earnedQuery.refetch;
  useEffect(() => {
    if (!userId) {
      return undefined;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refetchEarned().catch(() => {});
      }
    });
    return () => subscription.remove();
  }, [userId, refetchEarned]);

  // Turn newly earned records into a one-at-a-time popup queue.
  useEffect(() => {
    if (!userId || presentedForRef.current !== userId || presentedIds === null) {
      return;
    }
    if (!Array.isArray(earnedAchievements)) {
      return;
    }

    // First run for this user: baseline everything already earned, quietly.
    if (baselinePendingRef.current) {
      const earnedIds = earnedAchievements
        .map((achievement) => achievement?.achievementId)
        .filter(Boolean);
      baselinePendingRef.current = false;
      earnedIds.forEach((id) => handledIdsRef.current.add(id));
      setPresentedIds(earnedIds);
      writePresentedAchievementIds(userId, earnedIds).catch(() => {});
      return;
    }
    const fresh = findUnpresentedAchievements(
      earnedAchievements,
      presentedIds,
      handledIdsRef.current,
    );
    if (fresh.length === 0) {
      return;
    }
    fresh.forEach((achievement) => handledIdsRef.current.add(achievement.achievementId));
    setQueue((current) => {
      const queuedIds = new Set(current.map((achievement) => achievement.achievementId));
      return [...current, ...fresh.filter((a) => !queuedIds.has(a.achievementId))];
    });
  }, [userId, presentedIds, earnedAchievements]);

  const dismissCurrent = useCallback(() => {
    const current = queue[0];
    // The dialog fires dismissal from both its button and onOpenChange;
    // ignore the second signal for the same achievement.
    if (!current || !userId || dismissingIdRef.current === current.achievementId) {
      return;
    }
    dismissingIdRef.current = current.achievementId;

    const achievementId = current.achievementId;
    setQueue((queued) => queued.slice(1));
    setPresentedIds((presented) => {
      const next = [...new Set([...(presented ?? []), achievementId])];
      writePresentedAchievementIds(userId, next).catch(() => {});
      return next;
    });

    // EXP totals are derived from the same earned list; refresh the profile
    // through the existing infrastructure so any EXP-bearing fields settle.
    refreshProfile().catch(() => {});
  }, [queue, userId, refreshProfile]);

  const current = queue[0] ?? null;

  return (
    <>
      {children}
      <AchievementUnlockDialog
        achievement={isOnboarded ? current : null}
        position={1}
        total={queue.length}
        onDismiss={dismissCurrent}
      />
    </>
  );
}
