import {
  buildRouteMetrics,
  coordinateDistanceMeters,
} from '../active-routes/routeProgressGeometry';

/**
 * Pure route-draft geometry: turning KML lines into one route, snapping
 * landmarks onto it, and measuring position along the route (never
 * straight-line distance from the start).
 */

// Two consecutive KML lines whose ends meet within this gap are treated as
// one continuous route split across placemarks; anything wider is a
// disconnected route and must not be silently joined.
export const LINE_JOIN_TOLERANCE_METERS = 25;

export function routeBounds(coordinates = []) {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  coordinates.forEach(([longitude, latitude]) => {
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      return;
    }
    west = Math.min(west, longitude);
    south = Math.min(south, latitude);
    east = Math.max(east, longitude);
    north = Math.max(north, latitude);
  });

  if (!Number.isFinite(west)) {
    return null;
  }
  return [
    [west, south],
    [east, north],
  ];
}

/**
 * Joins KML LineStrings into a single route in document order.
 *
 * Returns { coordinates, error } — `error` is a human-readable message when
 * the lines cannot form one valid route (no line, or disconnected lines).
 */
export function joinRouteLines(lines = []) {
  const usable = lines.filter(
    (line) => Array.isArray(line.coordinates) && line.coordinates.length >= 2,
  );

  if (!usable.length) {
    return {
      coordinates: [],
      error:
        'No route path was found in that KML. Draw the route as a line in Google My Maps and export again.',
    };
  }

  const coordinates = [...usable[0].coordinates];

  for (let index = 1; index < usable.length; index += 1) {
    const next = usable[index].coordinates;
    const gap = coordinateDistanceMeters(
      coordinates[coordinates.length - 1],
      next[0],
    );
    if (gap > LINE_JOIN_TOLERANCE_METERS) {
      return {
        coordinates: [],
        error:
          `This KML contains ${usable.length} disconnected route lines, so they cannot be joined into one route. ` +
          'Keep only one continuous route line in Google My Maps and export again.',
      };
    }
    // Skip the duplicated join vertex (or keep both when there is a tiny gap).
    coordinates.push(...(gap <= 0.01 ? next.slice(1) : next));
  }

  return { coordinates, error: null };
}

/**
 * Snaps a lon/lat onto the nearest point of the route polyline and reports
 * how far along the route that point is. Projection is done in a local
 * equirectangular plane scaled by cos(latitude), which is accurate enough
 * for snapping at route scale.
 */
export function snapToRoute(metrics, longitude, latitude) {
  const { coordinates, cumulative, lengthMeters } = metrics ?? {};
  if (!coordinates?.length || !lengthMeters) {
    return null;
  }
  if (coordinates.length === 1) {
    return {
      longitude: coordinates[0][0],
      latitude: coordinates[0][1],
      distanceMeters: 0,
      percent: 0,
    };
  }

  const cosLat = Math.cos((latitude * Math.PI) / 180) || 1e-9;
  const toXY = ([lon, lat]) => [lon * cosLat, lat];

  let best = null;

  for (let index = 0; index < coordinates.length - 1; index += 1) {
    const [ax, ay] = toXY(coordinates[index]);
    const [bx, by] = toXY(coordinates[index + 1]);
    const [px, py] = toXY([longitude, latitude]);

    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    const fraction =
      lengthSq > 0
        ? Math.min(Math.max(((px - ax) * dx + (py - ay) * dy) / lengthSq, 0), 1)
        : 0;

    const snappedLon = ax + dx * fraction;
    const snappedLat = ay + dy * fraction;
    const snapped = [snappedLon / cosLat, snappedLat];
    const offRoute = coordinateDistanceMeters(
      snapped,
      [longitude, latitude],
    );

    if (!best || offRoute < best.offRouteMeters) {
      const segmentMeters = cumulative[index + 1] - cumulative[index];
      const distanceMeters = cumulative[index] + segmentMeters * fraction;
      best = {
        longitude: snapped[0],
        latitude: snapped[1],
        distanceMeters,
        percent: (distanceMeters / lengthMeters) * 100,
        offRouteMeters: offRoute,
      };
    }
  }

  return best;
}

export function metricsForCoordinates(coordinates = []) {
  return buildRouteMetrics(coordinates);
}

/** GeoJSON FeatureCollection holding the single route line. */
export function routeFeatureCollection(coordinates = []) {
  if (!coordinates.length) {
    return { type: 'FeatureCollection', features: [] };
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates },
      },
    ],
  };
}
