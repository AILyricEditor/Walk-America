export const METERS_PER_MILE = 1609.344;

export function mapSavedRouteRow(row) {
  if (!row?.id || !row?.name) {
    throw new Error('Saved route data is incomplete.');
  }

  const geometry = row.route_geometry ?? {};

  return {
    id: row.id,
    name: row.name,
    startingLocation: row.start_location ?? null,
    destinationLocation: row.destination ?? null,
    waypoints: Array.isArray(row.waypoints) ? row.waypoints : [],
    route: {
      geometry: geometry.geometry ?? null,
      bounds: geometry.bounds ?? null,
      stops: Array.isArray(geometry.stops) ? geometry.stops : [],
      distanceMiles: Number(row.distance_meters) / METERS_PER_MILE,
      durationSeconds: Number(row.duration_seconds),
      directions: Array.isArray(row.directions) ? row.directions : [],
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function buildSavedRoutePayload({ name, route, stops }) {
  const trimmedName = String(name ?? '').trim();

  if (!trimmedName) {
    throw new Error('Enter a name for this route.');
  }

  if (
    !route?.geometry ||
    !Array.isArray(route.directions) ||
    !Number.isFinite(route.distanceMiles) ||
    !Number.isFinite(route.durationSeconds)
  ) {
    throw new Error('There is no complete route to save.');
  }

  if (!Array.isArray(stops) || stops.length < 2) {
    throw new Error('A route needs a starting point and destination.');
  }

  return {
    name: trimmedName,
    start_location: stops[0],
    destination: stops[stops.length - 1],
    waypoints: stops.slice(1, -1),
    route_geometry: {
      geometry: route.geometry,
      bounds: route.bounds,
      stops: route.stops,
    },
    distance_meters: Math.round(route.distanceMiles * METERS_PER_MILE),
    duration_seconds: route.durationSeconds,
    directions: route.directions,
  };
}
