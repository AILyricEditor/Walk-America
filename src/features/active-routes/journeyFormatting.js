import { METERS_PER_MILE } from '../saved-routes/savedRouteMapping';

/** Formats a Supabase timestamp for route cards, or null when unavailable. */
export function formatJourneyDate(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Final distance progress for a finished journey. Returns null when no final
 * distance was recorded, so the UI never shows invented progress.
 */
export function getFinalProgress(journey) {
  const rawFinal = journey?.finalDistanceMeters;

  if (rawFinal === null || rawFinal === undefined) {
    return null;
  }

  const finalMeters = Number(rawFinal);
  const routeMeters = Number(journey?.route?.distanceMiles) * METERS_PER_MILE;

  if (!Number.isFinite(finalMeters) || finalMeters < 0) {
    return null;
  }

  if (!Number.isFinite(routeMeters) || routeMeters <= 0) {
    return null;
  }

  return {
    meters: finalMeters,
    miles: finalMeters / METERS_PER_MILE,
    progress: Math.min(finalMeters / routeMeters, 1),
  };
}
