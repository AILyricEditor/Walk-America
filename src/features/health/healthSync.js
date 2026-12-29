import { useEffect, useSyncExternalStore } from 'react';

import { toast } from '../../components/ui/toast';
import { getPermissionStatus, isAvailable, requestStepsPermission } from './health';

/**
 * Central Health Connect sync state for the UI.
 *
 * Permission/availability are checked once (deduped, throttled) — on mount and
 * when the app returns to the foreground — not before every step read. Step
 * reads go through guardedRead(), which attempts the aggregate directly and
 * classifies failures: permission denial only from permission errors, rate
 * limiting gets exponential backoff, everything else is a generic failure.
 * A failed read never replaces the last good data (React Query keeps it) and
 * never becomes zero steps.
 */

export const SYNC_ERROR = {
  PERMISSION: 'permission',
  RATE_LIMITED: 'rate-limited',
  UNAVAILABLE: 'unavailable',
  ERROR: 'error',
};

const RATE_LIMIT_BASE_MS = 5 * 1000;
const RATE_LIMIT_MAX_MS = 5 * 60 * 1000;
const CHECK_THROTTLE_MS = 5 * 1000;

const FRIENDLY_MESSAGES = {
  [SYNC_ERROR.PERMISSION]: 'Health Connect step permission is needed to read your steps.',
  [SYNC_ERROR.RATE_LIMITED]:
    'Android has temporarily limited synchronization. Your steps are safe and syncing will retry shortly.',
  [SYNC_ERROR.UNAVAILABLE]: 'Step synchronization is temporarily unavailable.',
  [SYNC_ERROR.ERROR]: 'Couldn’t sync your steps. We’ll try again automatically.',
};

/** Classifies a Health Connect failure. Rate-limit/unavailable are never permission denial. */
export function classifyHealthConnectError(error) {
  const code = String(error?.code ?? '');
  const text = `${code} ${error?.message ?? ''}`.toLowerCase();

  if (code.includes('PERMISSION') || text.includes('permission') && (text.includes('not granted') || text.includes('revoked') || text.includes('denied'))) {
    return SYNC_ERROR.PERMISSION;
  }
  if (
    code.includes('RATE_LIMIT') ||
    /rate.?limit|too many requests|quota|429|try again later/.test(text)
  ) {
    return SYNC_ERROR.RATE_LIMITED;
  }
  if (code.includes('UNAVAILABLE') || code.includes('UNSUPPORTED')) {
    return SYNC_ERROR.UNAVAILABLE;
  }
  return SYNC_ERROR.ERROR;
}

export function friendlySyncMessage(kind) {
  return FRIENDLY_MESSAGES[kind] ?? FRIENDLY_MESSAGES[SYNC_ERROR.ERROR];
}

function classifiedError(error, kind) {
  const wrapped = new Error(friendlySyncMessage(kind));
  wrapped.code = error?.code ?? `ERR_HEALTH_CONNECT_${kind.toUpperCase().replace('-', '_')}`;
  wrapped.kind = kind;
  wrapped.cause = error;
  return wrapped;
}

let state = {
  availability: 'checking', // checking | ready | unavailable
  availabilityMessage: null,
  permission: 'unknown', // unknown | checking | granted | denied
  errorKind: null, // last sync failure kind (cleared on success)
};
const listeners = new Set();
let checkPromise = null;
let lastCheckedAt = 0;
let rateLimitCount = 0;
let nextRetryAt = 0;
let hadSyncError = false;
let hadSuccessfulRead = false;
const inFlight = new Map();

function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export function getHealthSyncState() {
  return state;
}

/** Ms until a rate-limited retry is allowed (0 = allowed now). */
export function getRateLimitDelayMs() {
  return Math.max(0, nextRetryAt - Date.now());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * One availability + permission check, deduped while in flight and throttled
 * between checks. This is the ONLY place getPermissionStatus() is called for
 * step-sync hooks (plus the explicit user-requested permission flow).
 */
export function checkHealthConnection({ force = false } = {}) {
  if (checkPromise) {
    return checkPromise;
  }
  if (!force && Date.now() - lastCheckedAt < CHECK_THROTTLE_MS && state.availability !== 'checking') {
    return Promise.resolve(state);
  }

  checkPromise = (async () => {
    setState({ permission: state.permission === 'granted' ? 'granted' : 'checking' });
    try {
      const result = await isAvailable();
      lastCheckedAt = Date.now();
      if (!result.available) {
        setState({ availability: 'unavailable', availabilityMessage: result.message, permission: 'unknown' });
        return state;
      }
      setState({ availability: 'ready', availabilityMessage: null });
      try {
        const status = await getPermissionStatus();
        setState({ permission: status.granted ? 'granted' : 'denied' });
      } catch (error) {
        // A failed status check is not a denial; the read itself will classify.
        setState({ permission: 'unknown', errorKind: classifyHealthConnectError(error) });
      }
    } catch (error) {
      lastCheckedAt = Date.now();
      setState({
        availability: 'unavailable',
        availabilityMessage: friendlySyncMessage(SYNC_ERROR.UNAVAILABLE),
        errorKind: classifyHealthConnectError(error),
      });
    } finally {
      checkPromise = null;
    }
    return state;
  })();

  return checkPromise;
}

/** Explicit user action (Connect/Reconnect buttons). Updates central permission state. */
export async function requestHealthStepsPermission() {
  const result = await requestStepsPermission();
  setState({ permission: result.granted ? 'granted' : 'denied' });
  if (result.granted) {
    rateLimitCount = 0;
    nextRetryAt = 0;
    setState({ errorKind: null });
  }
  return result;
}

function noteSuccess() {
  const recovered = hadSyncError && hadSuccessfulRead;
  hadSuccessfulRead = true;
  hadSyncError = false;
  rateLimitCount = 0;
  nextRetryAt = 0;
  setState({
    permission: 'granted',
    availability: 'ready',
    availabilityMessage: null,
    errorKind: null,
  });
  if (recovered) {
    // Brief confirmation only on recovery from a visible failure, de-duped by id.
    toast.success('Health Connect synced', { id: 'health-connect-recovered' });
  }
}

function noteFailure(kind) {
  hadSyncError = true;
  if (kind === SYNC_ERROR.PERMISSION) {
    setState({ permission: 'denied', errorKind: kind });
  } else if (kind === SYNC_ERROR.UNAVAILABLE) {
    setState({ availability: 'unavailable', availabilityMessage: friendlySyncMessage(kind), errorKind: kind });
  } else if (kind === SYNC_ERROR.RATE_LIMITED) {
    rateLimitCount += 1;
    const delay = Math.min(RATE_LIMIT_MAX_MS, RATE_LIMIT_BASE_MS * 2 ** (rateLimitCount - 1));
    nextRetryAt = Date.now() + delay;
    setState({ errorKind: kind });
  } else {
    setState({ errorKind: kind });
  }
}

/**
 * Runs a Health Connect aggregate read with:
 * - in-flight dedupe per key (multiple components share one request),
 * - a rate-limit backoff gate (no tight-loop retries; rejects with the
 *   classified rate-limited error without touching Health Connect),
 * - centralized permission/error state updated from the actual failure.
 * Errors are rethrown (classified, friendly message) — never converted to 0.
 */
export function guardedRead(key, readFn) {
  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const promise = (async () => {
    if (Date.now() < nextRetryAt) {
      // Backoff gate: fail fast without touching Health Connect (state already set).
      throw classifiedError(null, SYNC_ERROR.RATE_LIMITED);
    }
    try {
      const result = await readFn();
      noteSuccess();
      return result;
    } catch (error) {
      const kind = classifyHealthConnectError(error);
      noteFailure(kind);
      throw classifiedError(error, kind);
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, promise);
  return promise;
}

/**
 * Shared hook: subscribes to central sync state, performs the initial check
 * once, and re-checks permission/availability on foreground return (throttled
 * and deduped across all mounted hooks).
 */
export function useHealthSync({ enabled = true } = {}) {
  const snapshot = useSyncExternalStore(subscribe, getHealthSyncState, getHealthSyncState);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    checkHealthConnection();
    return undefined;
  }, [enabled]);

  return snapshot;
}
