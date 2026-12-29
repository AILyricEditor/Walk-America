/**
 * Feedback conventions for Walk Across America.
 *
 * Toast (`toast` / `useToast()` from `@/components/ui/toast`) — temporary feedback:
 *   successful operations, short confirmations, achievements, brief warnings,
 *   non-critical errors, and recovery ("Synced"). Auto-dismisses.
 *
 * Inline Alert (`Alert` from `@/components/ui/alert`) — persistent conditions the
 * user must see/action on the current screen: missing Health Connect permission,
 * Health Connect unavailable, rate limiting, failed step sync, no connection,
 * route/sync warnings. Stays until dismissed or the condition clears
 * (control it with `visible`); pass `dismissible` only when dismissal is safe.
 *
 * Rules:
 * - Never show the same condition as both a toast and an alert.
 * - Never show raw technical errors (`error.message`, stack/provider text);
 *   map them to the friendly copy below (or equivalent) at the call site.
 * - Prefer a stable `id` for toasts so retries update one message, not many.
 */
import { toast } from '../components/ui/toast';

/** Transient success/confirmation. `id` dedupes updates (e.g. loading -> success). */
export function toastSuccess(title, opts = {}) {
  return toast.success(title, opts);
}

/** Transient, non-critical error. For persistent conditions use an inline Alert instead. */
export function toastError(title, opts = {}) {
  return toast.error(title, opts);
}

/** Brief warning. For persistent conditions use an inline Alert instead. */
export function toastWarning(title, opts = {}) {
  return toast.warning(title, opts);
}

/**
 * Inline Alert props for persistent Health Connect conditions.
 * Returns props for <Alert {...healthConnectAlert(kind, { onReconnect })} />.
 * `kind`: 'permission-missing' | 'unavailable' | 'rate-limited' | 'sync-failed' | 'offline'
 */
export function healthConnectAlert(kind, { onReconnect, onDismiss } = {}) {
  const base = { appearance: 'soft', dismissible: true, onDismiss };
  switch (kind) {
    case 'permission-missing':
      return {
        ...base,
        variant: 'warning',
        title: 'Health Connect permission needed',
        description: 'Walk Across America needs step access to count your walk. Reconnect Health Connect to grant it.',
        ...(onReconnect ? { action: { label: 'Reconnect', onPress: onReconnect } } : {}),
      };
    case 'unavailable':
      return {
        ...base,
        variant: 'warning',
        title: "Health Connect isn't available",
        description: 'Your steps can\'t be read right now. Try again in a moment, or check that Health Connect is installed and up to date.',
      };
    case 'rate-limited':
      return {
        ...base,
        variant: 'warning',
        title: 'Syncing paused for a bit',
        description: 'We\'re syncing too often right now. Your steps are safe — synchronization will retry automatically shortly.',
      };
    case 'offline':
      return {
        ...base,
        variant: 'warning',
        title: 'You appear to be offline',
        description: 'Steps will sync automatically once your connection is back.',
      };
    case 'sync-failed':
    default:
      return {
        ...base,
        variant: 'danger',
        title: 'Steps couldn\'t sync',
        description: 'Something went wrong while syncing. Your steps are saved on this device and we\'ll try again automatically.',
        ...(onReconnect ? { action: { label: 'Try again', onPress: onReconnect } } : {}),
      };
  }
}

/**
 * Maps a healthSync error kind ('permission' | 'rate-limited' | 'unavailable'
 * | 'error') to inline Alert props. Returns null when there is no error.
 */
export function alertPropsForSyncError(kind, { onReconnect, onRetry, onDismiss } = {}) {
  if (!kind) {
    return null;
  }
  switch (kind) {
    case 'permission':
      return healthConnectAlert('permission-missing', { onReconnect, onDismiss });
    case 'rate-limited':
      return healthConnectAlert('rate-limited', { onDismiss });
    case 'unavailable':
      return healthConnectAlert('unavailable', { onDismiss });
    default:
      return healthConnectAlert('sync-failed', { onReconnect: onRetry, onDismiss });
  }
}

export { toast };
