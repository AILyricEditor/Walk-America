import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '../../providers/AuthProvider';
import { AchievementUnlockDialog } from './AchievementUnlockDialog';
import { markAchievementSeen } from './earnedAchievementsApi';
import { earnedAchievementsKeys, useEarnedAchievements } from './useEarnedAchievements';
import { LevelUpDialog } from './LevelUpDialog';
import { markUserLevelSeen } from './progressionApi';
import { progressionKeys, useProgression } from './useProgression';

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
 * Seen state lives in the database (`user_achievements.seen_at`, migration
 * 0017): NULL means the unlock popup has not been acknowledged yet. The
 * signed-in user's unseen earned achievements are queued oldest-first and
 * presented one at a time. Dismissing a popup first persists `seen_at` for
 * that record and only then advances the queue, so the popup cannot replay
 * on another device or after a restart. If marking seen fails, the popup
 * stays up with an error so the user can retry — the notification is never
 * silently dropped.
 *
 * Level-up notifications (Phase 4) reuse this provider but keep a separate
 * queue fed by `user_level_history.seen_at` from the progression query:
 * one popup per level, ascending, each persisted via the
 * `mark_user_level_seen` RPC before advancing. The two queues are
 * coordinated so only one celebratory popup is ever presented at a time —
 * achievement popups go first, level-ups follow once the achievement
 * queue drains (the level-up that triggered them is usually the
 * achievement that just paid out the EXP).
 */

const UNLOCK_POLL_INTERVAL_MS = 15 * 1000;

/** Unseen earned achievements not already handled this session, oldest first. */
export function findUnseenAchievements(achievements, handledIds) {
  const handled = handledIds instanceof Set ? handledIds : new Set(handledIds ?? []);

  return (achievements ?? [])
    .filter(
      (achievement) =>
        achievement?.achievementId &&
        !achievement.seenAt &&
        !handled.has(achievement.achievementId),
    )
    .sort((a, b) => String(a.earnedAt ?? '').localeCompare(String(b.earnedAt ?? '')));
}

/** Unseen level-up history not already handled this session, lowest level first. */
export function findUnseenLevelUps(levelHistory, handledIds) {
  const handled = handledIds instanceof Set ? handledIds : new Set(handledIds ?? []);

  return (levelHistory ?? [])
    .filter(
      (entry) =>
        entry?.id && Number.isFinite(Number(entry.level)) && !entry.seenAt && !handled.has(entry.id),
    )
    .sort((a, b) => Number(a.level) - Number(b.level));
}

export function AchievementUnlockProvider({ children }) {
  const { user, isOnboarded, refreshProfile } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();

  const earnedQuery = useEarnedAchievements(userId, {
    refetchInterval: UNLOCK_POLL_INTERVAL_MS,
  });
  const earnedAchievements = earnedQuery.data?.achievements;

  // Player progression sync: mounting this query runs the server-side sync
  // RPC at authenticated app initialization, and the foreground handler
  // below refetches it. Award flows invalidate it too. The same query feeds
  // the avatar badge, level page and the level-up queue below.
  const progressionQuery = useProgression(userId);
  const unseenLevelUps = progressionQuery.data?.unseenLevelUps;

  const [queue, setQueue] = useState([]);
  const [dismissError, setDismissError] = useState(null);
  const [levelQueue, setLevelQueue] = useState([]);
  const [levelDismissError, setLevelDismissError] = useState(null);
  // Ids already queued/dismissed this session; in-memory only (not
  // persistence), it stops a refetch from queueing the same unseen
  // achievement twice before its seen_at write has landed.
  const handledIdsRef = useRef(new Set());
  const dismissInFlightRef = useRef(null);
  const handledLevelIdsRef = useRef(new Set());
  const levelDismissInFlightRef = useRef(null);

  // Reset presentation state on any user change so one account's queue can
  // never leak into another's.
  useEffect(() => {
    handledIdsRef.current = new Set();
    dismissInFlightRef.current = null;
    handledLevelIdsRef.current = new Set();
    levelDismissInFlightRef.current = null;
    setQueue([]);
    setDismissError(null);
    setLevelQueue([]);
    setLevelDismissError(null);
  }, [userId]);

  // Refetch on foreground so awards/seen-state from other devices surface.
  const refetchEarned = earnedQuery.refetch;
  useEffect(() => {
    if (!userId) {
      return undefined;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refetchEarned().catch(() => {});
        queryClient.invalidateQueries({ queryKey: progressionKeys.all });
      }
    });
    return () => subscription.remove();
  }, [userId, refetchEarned, queryClient]);

  // Turn unseen earned records into a one-at-a-time popup queue.
  useEffect(() => {
    if (!userId || !Array.isArray(earnedAchievements)) {
      return;
    }

    const fresh = findUnseenAchievements(earnedAchievements, handledIdsRef.current);
    if (fresh.length === 0) {
      return;
    }
    fresh.forEach((achievement) => handledIdsRef.current.add(achievement.achievementId));
    setQueue((current) => {
      const queuedIds = new Set(current.map((achievement) => achievement.achievementId));
      return [...current, ...fresh.filter((a) => !queuedIds.has(a.achievementId))];
    });
  }, [userId, earnedAchievements]);

  // Turn unseen level-up history into its own one-at-a-time queue, lowest
  // level first. Records only appear here after the progression sync has
  // run (the query syncs before reading history), and already-acknowledged
  // records (seen_at set, on any device) are never queued.
  useEffect(() => {
    if (!userId || !Array.isArray(unseenLevelUps)) {
      return;
    }

    const fresh = findUnseenLevelUps(unseenLevelUps, handledLevelIdsRef.current);
    if (fresh.length === 0) {
      return;
    }
    fresh.forEach((entry) => handledLevelIdsRef.current.add(entry.id));
    setLevelQueue((current) => {
      const queuedIds = new Set(current.map((entry) => entry.id));
      const queuedLevels = new Set(current.map((entry) => entry.level));
      return [
        ...current,
        ...fresh.filter(
          (entry) => !queuedIds.has(entry.id) && !queuedLevels.has(entry.level),
        ),
      ].sort((a, b) => Number(a.level) - Number(b.level));
    });
  }, [userId, unseenLevelUps]);

  const dismissCurrent = useCallback(() => {
    const current = queue[0];
    if (!current || !userId) {
      return Promise.resolve();
    }

    // The dialog signals dismissal from both its button and onOpenChange;
    // share one in-flight write per achievement instead of double-marking.
    if (dismissInFlightRef.current?.achievementId === current.achievementId) {
      return dismissInFlightRef.current.promise;
    }

    const achievementId = current.achievementId;
    setDismissError(null);

    const promise = (async () => {
      try {
        await markAchievementSeen(userId, achievementId);
      } catch (error) {
        // Keep the popup (and queue position) so the user can retry; the
        // dialog's promise handling shakes and keeps it open on rejection.
        dismissInFlightRef.current = null;
        setDismissError(
          error?.message ?? 'Could not save this unlock. Please try again.',
        );
        console.warn('[achievements] mark seen failed', {
          achievementId,
          message: error?.message ?? String(error),
        });
        throw error;
      }

      dismissInFlightRef.current = null;
      setQueue((queued) =>
        queued.filter((achievement) => achievement.achievementId !== achievementId),
      );

      // Refresh seen state everywhere this query is read, and settle any
      // EXP-bearing profile fields through the existing infrastructure.
      queryClient.invalidateQueries({ queryKey: earnedAchievementsKeys.all });
      refreshProfile().catch(() => {});
    })();

    dismissInFlightRef.current = { achievementId, promise };
    return promise;
  }, [queue, userId, queryClient, refreshProfile]);

  const dismissCurrentLevelUp = useCallback(() => {
    const currentEntry = levelQueue[0];
    if (!currentEntry || !userId) {
      return Promise.resolve();
    }

    if (levelDismissInFlightRef.current?.entryId === currentEntry.id) {
      return levelDismissInFlightRef.current.promise;
    }

    const entryId = currentEntry.id;
    const level = Number(currentEntry.level);
    setLevelDismissError(null);

    const promise = (async () => {
      try {
        // Persist seen_at first; only advance once the database confirms.
        // The RPC is scoped to the authenticated user and is idempotent:
        // if another device already acknowledged this level-up, it returns
        // success (marked: false) and we simply move on.
        await markUserLevelSeen(userId, level);
      } catch (error) {
        // Keep the popup open so the user can retry; the dialog's promise
        // handling shakes and keeps it open on rejection.
        levelDismissInFlightRef.current = null;
        setLevelDismissError(
          error?.message ?? 'Could not save this level-up. Please try again.',
        );
        console.warn('[progression] level-up mark seen failed', {
          level,
          message: error?.message ?? String(error),
        });
        throw error;
      }

      levelDismissInFlightRef.current = null;
      setLevelQueue((queued) =>
        queued.filter((entry) => entry.id !== entryId),
      );

      // Refresh everywhere progression is read: avatar badge, level page
      // history, and this queue's source data.
      queryClient.invalidateQueries({ queryKey: progressionKeys.all });
    })();

    levelDismissInFlightRef.current = { entryId, promise };
    return promise;
  }, [levelQueue, userId, queryClient]);

  const current = queue[0] ?? null;
  const currentLevelUp = levelQueue[0] ?? null;

  // Coordination: exactly one celebratory popup at a time. Achievement
  // popups present first; level-ups follow once the achievement queue has
  // drained. If an achievement arrives while a level-up is showing, the
  // level-up yields (still unseen, still queued) and resumes afterwards.
  const showLevelUp = Boolean(isOnboarded && currentLevelUp && queue.length === 0);

  return (
    <>
      {children}
      <AchievementUnlockDialog
        achievement={isOnboarded && !showLevelUp ? current : null}
        position={1}
        total={queue.length}
        error={dismissError}
        onDismiss={dismissCurrent}
      />
      <LevelUpDialog
        entry={showLevelUp ? currentLevelUp : null}
        position={1}
        total={levelQueue.length}
        error={levelDismissError}
        onDismiss={dismissCurrentLevelUp}
      />
    </>
  );
}
