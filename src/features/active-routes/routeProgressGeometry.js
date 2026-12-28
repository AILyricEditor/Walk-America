/**
 * Maps walked distance onto the pedestrian route geometry stored in a
 * journey's route_snapshot. Pure math only (no React Native imports), so the
 * same helpers run on native, web, and in plain Node verification scripts.
 *
 * Geometry coordinates are GeoJSON positions: [longitude, latitude].
 */

const EARTH_RADIUS_METERS = 6371000;
// Consecutive coordinates closer than this are treated as the same vertex.
const DUPLICATE_POINT_METERS = 0.01;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}

function isCoordinate(value) {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    Number.isFinite(Number(value[0])) &&
    Number.isFinite(Number(value[1])) &&
    Math.abs(Number(value[0])) <= 180 &&
    Math.abs(Number(value[1])) <= 90
  );
}

export function coordinateDistanceMeters(a, b) {
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const deltaLat = toRadians(lat2 - lat1);
  const deltaLon = toRadians(lon2 - lon1);
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(deltaLon / 2) ** 2;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Flattens any geometry shape the app may have stored (GeoJSON Feature,
 * FeatureCollection, LineString, MultiLineString, GeometryCollection, or a
 * nested `geometry` object) into one ordered list of coordinates.
 */
export function extractRouteCoordinates(geometry) {
  const collected = [];

  const pushCoordinate = (coordinate) => {
    if (!isCoordinate(coordinate)) {
      return;
    }

    const point = [Number(coordinate[0]), Number(coordinate[1])];
    const previous = collected[collected.length - 1];

    if (
      !previous ||
      coordinateDistanceMeters(previous, point) > DUPLICATE_POINT_METERS
    ) {
      collected.push(point);
    }
  };

  const visit = (value) => {
    if (!value || typeof value !== 'object') {
      return;
    }

    if (value.type === 'FeatureCollection') {
      (value.features ?? []).forEach(visit);
      return;
    }

    if (value.type === 'Feature') {
      visit(value.geometry);
      return;
    }

    if (value.type === 'LineString') {
      (value.coordinates ?? []).forEach(pushCoordinate);
      return;
    }

    if (value.type === 'MultiLineString') {
      (value.coordinates ?? []).forEach((line) =>
        (line ?? []).forEach(pushCoordinate),
      );
      return;
    }

    if (value.type === 'GeometryCollection') {
      (value.geometries ?? []).forEach(visit);
      return;
    }

    // Some snapshots wrap the GeoJSON feature in another object.
    if (value.geometry) {
      visit(value.geometry);
    }
  };

  visit(geometry);

  return collected;
}

/** Cumulative haversine distance for an ordered coordinate list. */
export function buildRouteMetrics(coordinates = []) {
  const points = [];

  coordinates.forEach((coordinate) => {
    if (!isCoordinate(coordinate)) {
      return;
    }

    const point = [Number(coordinate[0]), Number(coordinate[1])];
    const previous = points[points.length - 1];

    if (
      !previous ||
      coordinateDistanceMeters(previous, point) > DUPLICATE_POINT_METERS
    ) {
      points.push(point);
    }
  });

  const cumulative = [0];

  for (let index = 1; index < points.length; index += 1) {
    cumulative.push(
      cumulative[index - 1] +
        coordinateDistanceMeters(points[index - 1], points[index]),
    );
  }

  return {
    coordinates: points,
    cumulative,
    lengthMeters: cumulative[cumulative.length - 1] ?? 0,
  };
}

// Route geometry objects come from React Query data and keep their identity
// between renders, so their measured lengths are cached instead of recomputed.
const metricsCache = new WeakMap();

export function routeMetricsForGeometry(geometry) {
  if (geometry && typeof geometry === 'object') {
    const cached = metricsCache.get(geometry);

    if (cached) {
      return cached;
    }

    const metrics = buildRouteMetrics(extractRouteCoordinates(geometry));
    metricsCache.set(geometry, metrics);
    return metrics;
  }

  return buildRouteMetrics(extractRouteCoordinates(geometry));
}

function findSegmentIndex(cumulative, targetMeters) {
  let low = 0;
  let high = Math.max(cumulative.length - 2, 0);

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (cumulative[middle + 1] < targetMeters) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
}

function interpolateCoordinate(from, to, fraction) {
  return [
    from[0] + (to[0] - from[0]) * fraction,
    from[1] + (to[1] - from[1]) * fraction,
  ];
}

/**
 * Position at an exact distance along the route, interpolated between the two
 * surrounding vertices instead of snapping to the nearest one.
 */
export function positionAtDistance(metrics, targetMeters) {
  const { coordinates, cumulative, lengthMeters } = metrics;

  if (!coordinates?.length) {
    return null;
  }

  const target = clamp(targetMeters, 0, lengthMeters);

  if (coordinates.length === 1 || lengthMeters <= 0) {
    return {
      coordinate: [...coordinates[0]],
      meters: 0,
      segmentIndex: 0,
      fraction: 0,
    };
  }

  const segmentIndex = findSegmentIndex(cumulative, target);
  const segmentStart = cumulative[segmentIndex];
  const segmentEnd = cumulative[segmentIndex + 1];
  const segmentLength = segmentEnd - segmentStart;
  const fraction =
    segmentLength > 0 ? (target - segmentStart) / segmentLength : 0;

  return {
    coordinate: interpolateCoordinate(
      coordinates[segmentIndex],
      coordinates[segmentIndex + 1],
      fraction,
    ),
    meters: target,
    segmentIndex,
    fraction,
  };
}

function appendPoint(points, coordinate) {
  const previous = points[points.length - 1];

  if (
    !previous ||
    coordinateDistanceMeters(previous, coordinate) > DUPLICATE_POINT_METERS
  ) {
    points.push(coordinate);
  }
}

/**
 * The portion of the route between two distances, with interpolated boundary
 * points. Returns an empty list when the range has no length.
 */
export function sliceRoute(metrics, fromMeters, toMeters) {
  const { coordinates, cumulative, lengthMeters } = metrics;

  if (!coordinates?.length || lengthMeters <= 0) {
    return [];
  }

  const from = clamp(fromMeters, 0, lengthMeters);
  const to = clamp(toMeters, 0, lengthMeters);

  if (to <= from) {
    return [];
  }

  const start = positionAtDistance(metrics, from);
  const end = positionAtDistance(metrics, to);
  const points = [];

  appendPoint(points, start.coordinate);

  for (
    let index = start.segmentIndex + 1;
    index <= end.segmentIndex;
    index += 1
  ) {
    if (cumulative[index] > from && cumulative[index] < to) {
      appendPoint(points, [...coordinates[index]]);
    }
  }

  appendPoint(points, end.coordinate);

  return points;
}

/**
 * Splits a route into the three visual sections used by the journey cards.
 *
 * `routeMeters` is the authoritative journey distance from route_snapshot;
 * geometry length is scaled onto it so a completed journey always ends
 * exactly at the last route coordinate even when the routing provider's
 * distance and the coordinate polyline differ slightly.
 */
export function buildRouteProgress(
  geometry,
  routeMeters,
  completedMeters,
  todayMeters = 0,
) {
  const metrics = routeMetricsForGeometry(geometry);

  if (!metrics.coordinates.length || metrics.lengthMeters <= 0) {
    return null;
  }

  const total =
    Number.isFinite(Number(routeMeters)) && Number(routeMeters) > 0
      ? Number(routeMeters)
      : metrics.lengthMeters;
  const completed = clamp(completedMeters, 0, total);
  const today = clamp(todayMeters, 0, completed);
  const geometryScale = metrics.lengthMeters / total;
  const completedOnGeometry = completed * geometryScale;
  const todayOnGeometry = today * geometryScale;
  const todayStartOnGeometry = Math.max(
    completedOnGeometry - todayOnGeometry,
    0,
  );
  const position = positionAtDistance(metrics, completedOnGeometry);

  return {
    geometryMeters: metrics.lengthMeters,
    routeMeters: total,
    position: position?.coordinate ?? null,
    positionMeters: completed,
    segments: {
      completed: sliceRoute(metrics, 0, completedOnGeometry),
      today: sliceRoute(metrics, todayStartOnGeometry, completedOnGeometry),
      remaining: sliceRoute(metrics, completedOnGeometry, metrics.lengthMeters),
    },
  };
}

