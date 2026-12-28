import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = '@waa/journey-progress/v1';

function key(userId, journeyId) {
  return `${PREFIX}:${userId}:${journeyId}`;
}

export async function readCachedJourneyProgress(userId, journeyId) {
  if (!userId || !journeyId) {
    return null;
  }

  try {
    const raw = await AsyncStorage.getItem(key(userId, journeyId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function writeCachedJourneyProgress(userId, journeyId, value) {
  if (!userId || !journeyId || !value) {
    return;
  }

  try {
    await AsyncStorage.setItem(key(userId, journeyId), JSON.stringify(value));
  } catch {
    // Local cache is best-effort; never block progress.
  }
}
