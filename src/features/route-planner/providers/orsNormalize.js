const METERS_PER_MILE = 1609.344;

function providerError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function flattenGeometry(geometry) {
  if (geometry?.type === 'LineString') {
    return geometry.coordinates ?? [];
  }
  if (geometry?.type === 'MultiLineString') {
    return (geometry.coordinates ?? []).flat();
  }
  return [];
}

/**
 * ORS returns a GeoJSON line plus navigation steps. This stays independent of
 * React Native so it can be unit-tested directly.
 */
export function isOrsFerryStep(step) {
  const instruction = step?.instruction ?? '';
  return (
    /(take|board|ride|use)\s+(the\s+)?[^.]*\bferry\b/i.test(instruction) ||
    /\bferry\s+(crossing|terminal|route)\b/i.test(instruction)
  );
}

export function normalizeOrsRoute(payload) {
  const feature = payload?.features?.[0];

  if (!feature) {
    throw providerError(
      'The routing service returned no route.',
      'ERR_ORS_INVALID_RESPONSE',
    );
  }

  const coordinates = flattenGeometry(feature.geometry).map((point) => [
    Number(point?.[0]),
    Number(point?.[1]),
  ]);

  if (
    coordinates.length < 2 ||
    coordinates.some(
      ([longitude, latitude]) =>
        !Number.isFinite(longitude) ||
        !Number.isFinite(latitude) ||
        Math.abs(longitude) > 180 ||
        Math.abs(latitude) > 90,
    )
  ) {
    throw providerError(
      'The routing service returned invalid geometry.',
      'ERR_ORS_INVALID_RESPONSE',
    );
  }

  const properties = feature.properties ?? {};
  const segments = Array.isArray(properties.segments) ? properties.segments : [];
  const distanceMeters = Number(
    properties.summary?.distance ??
      segments.reduce((total, segment) => total + (Number(segment.distance) || 0), 0),
  );
  const durationSeconds = Number(
    properties.summary?.duration ??
      segments.reduce((total, segment) => total + (Number(segment.duration) || 0), 0),
  );

  if (
    !Number.isFinite(distanceMeters) ||
    !Number.isFinite(durationSeconds) ||
    distanceMeters < 0 ||
    durationSeconds < 0
  ) {
    throw providerError(
      'The routing service returned an incomplete summary.',
      'ERR_ORS_INVALID_RESPONSE',
    );
  }

  const directions = segments
    .flatMap((segment) => segment.steps ?? [])
    .map((step, index) => ({
      id: String(index),
      type: Number(step.type) || 0,
      instruction: step.instruction ?? '',
      travelType: isOrsFerryStep(step) ? 'ferry' : null,
      streetNames: step.name ? [step.name] : [],
      distanceMiles: (Number(step.distance) || 0) / METERS_PER_MILE,
      durationSeconds: Number(step.duration) || 0,
      beginShapeIndex: 0,
      endShapeIndex: 0,
    }))
    .filter((direction) => Boolean(direction.instruction));

  const ferryDirections = directions.filter(
    (direction) => direction.travelType === 'ferry',
  );

  return {
    coordinates,
    distanceMiles: distanceMeters / METERS_PER_MILE,
    durationSeconds,
    directions,
    hasFerry: ferryDirections.length > 0,
    ferryDirections,
    provider: 'ors',
  };
}
