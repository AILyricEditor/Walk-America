function hasGeolocation() {
  return typeof navigator !== 'undefined' && Boolean(navigator.geolocation);
}

/** Reads the browser's geolocation permission state when it exposes one. */
export async function getLocationPermissionStatus() {
  if (!hasGeolocation()) {
    return { status: 'unavailable', canAskAgain: false };
  }

  if (navigator.permissions?.query) {
    try {
      const result = await navigator.permissions.query({ name: 'geolocation' });

      return {
        status:
          result.state === 'granted'
            ? 'granted'
            : result.state === 'denied'
              ? 'denied'
              : 'undetermined',
        canAskAgain: result.state !== 'denied',
      };
    } catch {
      // Some browsers do not support querying geolocation permission.
    }
  }

  return { status: 'unknown', canAskAgain: true };
}

/** Triggers the browser prompt; the position itself is discarded. */
export function requestLocationPermission() {
  return new Promise(resolve => {
    if (!hasGeolocation()) {
      resolve({ status: 'unavailable', canAskAgain: false });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      () => resolve({ status: 'granted', canAskAgain: true }),
      error =>
        resolve(
          error.code === 1
            ? { status: 'denied', canAskAgain: false }
            : { status: 'unknown', canAskAgain: true },
        ),
      { timeout: 10000, maximumAge: 60000 },
    );
  });
}

/**
 * Browsers own the geolocation permission UI, so the app cannot open it.
 * Callers show browser-specific guidance when this returns false.
 */
export async function openLocationSettings() {
  return false;
}

export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!hasGeolocation()) {
      reject(new Error('unavailable'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          longitude: coords.longitude,
          latitude: coords.latitude,
        }),
      (error) => reject(new Error(error.code === 1 ? 'denied' : 'unavailable')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}
