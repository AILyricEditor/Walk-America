import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Local record of which earned achievements the unlock popup has already
 * been presented for, per user.
 *
 * This is presentation state only: `user_achievements` remains the source of
 * truth for ownership and is never written to from here. An id is stored
 * once its popup has been dismissed, so a restart never replays it, while an
 * achievement still queued when the app dies is presented again on the next
 * launch instead of being lost.
 *
 * Returns `null` when nothing has ever been stored for the user (first run
 * of this feature); the caller treats that case as a baseline and marks all
 * already-earned achievements as presented without showing popups.
 */

const PREFIX = '@waa/presented-achievements/v1';

function keyForUser(userId) {
  return `${PREFIX}:${userId}`;
}

function normalizeIds(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((id) => typeof id === 'string' && id.length > 0);
}

/**
 * @returns {Promise<string[]|null>} presented achievement ids, or null when
 *   no record exists yet for this user.
 */
export async function readPresentedAchievementIds(userId) {
  if (!userId) {
    return null;
  }

  try {
    const raw = await AsyncStorage.getItem(keyForUser(userId));
    if (!raw) {
      return null;
    }
    return normalizeIds(JSON.parse(raw));
  } catch {
    // A corrupt record must not replay every popup; treat it as a first run
    // so the caller re-baselines against the existing earned set.
    return null;
  }
}

export async function writePresentedAchievementIds(userId, ids) {
  if (!userId) {
    return;
  }

  try {
    await AsyncStorage.setItem(keyForUser(userId), JSON.stringify(normalizeIds(ids)));
  } catch {
    // Best-effort: a failed write may replay a popup after a restart, but it
    // must never block the unlock flow.
  }
}
