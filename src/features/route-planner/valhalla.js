/**
 * Valhalla pedestrian routing provider.
 *
 * Development uses the public FOSSGIS demo at valhalla1.openstreetmap.de.
 * It is a shared best-effort service, so requests stay user-triggered. Swap
 * this URL (or self-host Valhalla) without touching the UI.
 *
 * The public endpoint rejects requests whose direct path exceeds 100 km
 * ("Path distance exceeds the max distance limit: 100000 meters"), and
 * multiple locations do not bypass it. Long journeys are therefore routed
 * leg by leg, with each leg split adaptively:
 *
 * - The great-circle line to the leg destination is the coarse corridor.
 * - A probe point is placed along that corridor, but the accepted waypoint is
 *   the actual road coordinate returned by Valhalla for the section.
 * - The next section starts from that exact returned boundary.
 * - Spacing adapts using measured road distance, not straight-line distance.
 * - A failed probe is shrunk and retried for that section only.
 */
const VALHALLA_ROUTE_URL = 'https://valhalla1.openstreetmap.de/route';
const WALKING_COSTING = 'pedestrian';
const MAX_DIRECT_KM = 90;
const MIN_PROBE_KM = 25;
const TARGET_SECTION_KM = 100;
const MAX_PROBE_ATTEMPTS = 4;
const PROBE_SHRINK_FACTOR = 0.75;
const MAX_LEG_ITERATIONS = 200;
const REQUEST_TIMEOUT_MS = 30000;
const ROUTE_CACHE_LIMIT = 10;
const SECTION_CACHE_LIMIT = 300;
const EARTH_RADIUS_METERS = 6371000;
const MAX_SECTION_CONNECTION_METERS = 50;
const MAX_ENDPOINT_SNAP_METERS = 20000;
const BACKTRACK_ANGLE_DEGREES = 150;
const FERRY_MANEUVER_TYPE = 28;
const START_MANEUVER_TYPES = new Set([1, 2, 3]);
const ARRIVAL_MANEUVER_TYPES = new Set([4, 5, 6]);

const routeCache = new Map();
const sectionCache = new Map();

function routeError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function classifyRoutingError(message) {
  if (/max distance/i.test(message)) {
    return 'ERR_VALHALLA_MAX_DISTANCE';
  }
  if (/no suitable edges|no edge/i.test(message)) {
    return 'ERR_VALHALLA_SNAP';
  }
  if (/not found|could not find|no route|no path/i.test(message)) {
    return 'ERR_VALHALLA_NO_ROUTE';
  }
  return 'ERR_VALHALLA_HTTP';
}

function isValidLocation(location) {
  return (
    location &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    location.latitude >= -90 &&
    location.latitude <= 90 &&
    location.longitude >= -180 &&
    location.longitude <= 180
  );
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function distanceMeters(a, b) {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function coordinateDistanceMeters(a, b) {
  return distanceMeters(
    { latitude: a[1], longitude: a[0] },
    { latitude: b[1], longitude: b[0] },
  );
}

function interpolate(from, to, fraction) {
  return {
    latitude: from.latitude + (to.latitude - from.latitude) * fraction,
    longitude: from.longitude + (to.longitude - from.longitude) * fraction,
  };
}

function coordinateToLocation(coordinate) {
  return { latitude: coordinate[1], longitude: coordinate[0] };
}

function decodeValue(encoded, startIndex) {
  let result = 0;
  let shift = 0;
  let index = startIndex;
  let byte;

  do {
    byte = encoded.charCodeAt(index) - 63;
    index += 1;
    result |= (byte & 0x1f) << shift;
    shift += 5;
  } while (byte >= 0x20);

  return {
    value: result & 1 ? ~(result >> 1) : result >> 1,
    nextIndex: index,
  };
}

export function decodePolyline6(encoded) {
  const coordinates = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    const decodedLatitude = decodeValue(encoded, index);
    latitude += decodedLatitude.value;
    index = decodedLatitude.nextIndex;

    const decodedLongitude = decodeValue(encoded, index);
    longitude += decodedLongitude.value;
    index = decodedLongitude.nextIndex;

    coordinates.push([longitude / 1e6, latitude / 1e6]);
  }

  return coordinates;
}

function appendCoordinates(
  target,
  coordinates,
  { maxConnectionMeters = Infinity } = {},
) {
  coordinates.forEach((coordinate, index) => {
    if (index === 0 && target.length > 0) {
      const previous = target[target.length - 1];
      const gap = coordinateDistanceMeters(previous, coordinate);

      if (gap < 5) {
        return;
      }

      if (gap > maxConnectionMeters) {
        throw routeError(
          'The walking route sections did not connect cleanly. Try a different route.',
          'ERR_VALHALLA_DISCONTINUITY',
        );
      }
    }
    target.push(coordinate);
  });
}

function buildGeometry(legs) {
  const coordinates = [];

  legs.forEach((leg) => {
    if (leg?.shape) {
      appendCoordinates(coordinates, decodePolyline6(leg.shape));
    }
  });

  return coordinates;
}

function computeBounds(coordinates) {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  coordinates.forEach(([longitude, latitude]) => {
    west = Math.min(west, longitude);
    south = Math.min(south, latitude);
    east = Math.max(east, longitude);
    north = Math.max(north, latitude);
  });

  return [
    [west, south],
    [east, north],
  ];
}

function buildDirections(legs) {
  return legs.flatMap((leg, legIndex) =>
    (leg.maneuvers ?? [])
      .map((maneuver, maneuverIndex) => ({
        id: `${legIndex}-${maneuverIndex}`,
        type: Number(maneuver.type),
        instruction: maneuver.instruction,
        travelType: maneuver.travel_type ?? null,
        streetNames: maneuver.street_names ?? [],
        distanceMiles: Number(maneuver.length) || 0,
        durationSeconds: Number(maneuver.time) || 0,
      }))
      .filter((direction) => Boolean(direction.instruction)),
  );
}

function isFerryDirection(direction) {
  return (
    direction.type === FERRY_MANEUVER_TYPE || direction.travelType === 'ferry'
  );
}

async function fetchValhalla(body, { signal } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort();

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', abortFromCaller, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  let response;

  try {
    response = await fetch(VALHALLA_ROUTE_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      if (timedOut) {
        throw routeError(
          'The walking route service timed out. Try again or add a stop to shorten a section.',
          'ERR_VALHALLA_TIMEOUT',
        );
      }
      throw error;
    }
    throw routeError(
      'Could not reach the walking route service. Check your connection and try again.',
      'ERR_VALHALLA_NETWORK',
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', abortFromCaller);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errorBody = await response.json();
      detail = errorBody?.error ?? '';
    } catch (error) {
      detail = '';
    }

    throw routeError(
      detail || `Walking route request failed (${response.status}).`,
      classifyRoutingError(detail),
    );
  }

  return response.json();
}

async function requestRouteSection(from, to, { signal } = {}) {
  const cacheKey = [
    'pedestrian-no-ferry',
    `${from.latitude.toFixed(6)},${from.longitude.toFixed(6)}`,
    `${to.latitude.toFixed(6)},${to.longitude.toFixed(6)}`,
  ].join('|');
  const cached = sectionCache.get(cacheKey);

  if (cached) {
    return cached;
  }

  const payload = await fetchValhalla(
    {
      locations: [
        { lat: from.latitude, lon: from.longitude, type: 'break' },
        { lat: to.latitude, lon: to.longitude, type: 'break' },
      ],
      costing: WALKING_COSTING,
      costing_options: {
        pedestrian: {
          use_ferry: 0.0,
        },
      },
      units: 'miles',
      language: 'en-US',
    },
    { signal },
  );

  const trip = payload?.trip;

  if (!trip || trip.status !== 0) {
    const message =
      trip?.status_message || 'No walking route was found between these locations.';
    throw routeError(message, classifyRoutingError(message));
  }

  const coordinates = buildGeometry(trip.legs ?? []);
  if (coordinates.length < 2) {
    throw routeError(
      'Valhalla returned no walking route geometry.',
      'ERR_VALHALLA_EMPTY',
    );
  }

  const distanceMiles = Number(trip.summary?.length);
  const durationSeconds = Number(trip.summary?.time);

  if (!Number.isFinite(distanceMiles) || !Number.isFinite(durationSeconds)) {
    throw routeError(
      'Valhalla returned an incomplete route summary.',
      'ERR_VALHALLA_SUMMARY',
    );
  }

  const directions = buildDirections(trip.legs ?? []);
  const ferryDirections = directions.filter(isFerryDirection);

  if (trip.summary?.has_ferry || ferryDirections.length > 0) {
    const error = routeError(
      'A continuous land walking route is unavailable for this journey because it requires a ferry. Try adding a stop or choosing a different destination.',
      'ERR_VALHALLA_FERRY_REQUIRED',
    );
    error.ferryDirections = ferryDirections;
    throw error;
  }

  const result = {
    coordinates,
    distanceMiles,
    durationSeconds,
    directions,
  };

  if (sectionCache.size >= SECTION_CACHE_LIMIT) {
    sectionCache.delete(sectionCache.keys().next().value);
  }
  sectionCache.set(cacheKey, result);

  return result;
}

function bearingBetween(a, b) {
  const lat1 = toRadians(a[1]);
  const lat2 = toRadians(b[1]);
  const deltaLon = toRadians(b[0] - a[0]);
  const y = Math.sin(deltaLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

function sampleBearing(coordinates, fromEnd) {
  if (coordinates.length < 2) {
    return null;
  }

  if (fromEnd) {
    const end = coordinates[coordinates.length - 1];
    let index = coordinates.length - 2;
    while (index > 0 && coordinateDistanceMeters(coordinates[index], end) < 150) {
      index -= 1;
    }
    return bearingBetween(coordinates[index], end);
  }

  const start = coordinates[0];
  let index = 1;
  while (
    index < coordinates.length - 1 &&
    coordinateDistanceMeters(start, coordinates[index]) < 150
  ) {
    index += 1;
  }
  return bearingBetween(start, coordinates[index]);
}

function angleDifference(a, b) {
  const difference = Math.abs(a - b) % 360;
  return difference > 180 ? 360 - difference : difference;
}

function overlapsPrevious(previous, next) {
  const tail = previous.slice(-60);
  const head = next.slice(0, 60);
  let matches = 0;

  head.forEach((point) => {
    if (tail.some((other) => coordinateDistanceMeters(point, other) < 15)) {
      matches += 1;
    }
  });

  return matches >= 3;
}

function isBacktracking(previous, next) {
  const previousBearing = sampleBearing(previous, true);
  const nextBearing = sampleBearing(next, false);

  if (previousBearing === null || nextBearing === null) {
    return false;
  }

  return (
    angleDifference(previousBearing, nextBearing) > BACKTRACK_ANGLE_DEGREES &&
    overlapsPrevious(previous, next)
  );
}

function findOverlapEndIndex(previous, next) {
  const tail = previous.slice(-120);
  const head = next.slice(0, 120);
  let lastMatch = -1;

  head.forEach((point, index) => {
    if (tail.some((other) => coordinateDistanceMeters(point, other) < 15)) {
      lastMatch = index;
    }
  });

  return lastMatch + 1;
}

function nearestCoordinate(coordinates, point) {
  let nearest = coordinates[0];
  let best = Infinity;

  coordinates.forEach((coordinate) => {
    const distance = coordinateDistanceMeters(coordinate, point);
    if (distance < best) {
      best = distance;
      nearest = coordinate;
    }
  });

  return nearest;
}

async function trackSectionRequest(from, to, { signal, progress, onProgress }) {
  const result = await requestRouteSection(from, to, { signal });
  progress.completed += 1;
  if (progress.completed > progress.total) {
    progress.total = progress.completed;
  }
  onProgress?.({ ...progress });
  return result;
}

/**
 * A boundary can land past a junction on a stub, forcing the next section to
 * retrace the stub. Re-route only the two affected pieces, meeting at the
 * divergence point, instead of accepting the overlap or rebuilding the trip.
 */
async function repairBacktrackBoundary(sections, nextSection, context) {
  if (sections.length === 0) {
    return null;
  }

  const previous = sections[sections.length - 1].result;
  const overlapEnd = findOverlapEndIndex(previous.coordinates, nextSection.coordinates);

  if (overlapEnd <= 0 || overlapEnd >= nextSection.coordinates.length) {
    return null;
  }

  const divergence = nearestCoordinate(
    previous.coordinates,
    nextSection.coordinates[overlapEnd],
  );
  const previousStart = coordinateToLocation(previous.coordinates[0]);
  const nextEnd = coordinateToLocation(
    nextSection.coordinates[nextSection.coordinates.length - 1],
  );
  const divergenceLocation = coordinateToLocation(divergence);

  if (
    distanceMeters(previousStart, divergenceLocation) < 100 ||
    distanceMeters(divergenceLocation, nextEnd) < 100
  ) {
    return null;
  }

  try {
    const repairedPrevious = await trackSectionRequest(
      previousStart,
      divergenceLocation,
      context,
    );
    const repairedNext = await trackSectionRequest(
      divergenceLocation,
      nextEnd,
      context,
    );
    return { previous: repairedPrevious, next: repairedNext };
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    return null;
  }
}

async function routeLeg(from, to, { signal, progress, onProgress }) {
  const sections = [];
  let current = from;
  let ratio = 1.2;
  let iterations = 0;

  while (distanceMeters(current, to) / 1000 > MAX_DIRECT_KM) {
    iterations += 1;
    if (iterations > MAX_LEG_ITERATIONS) {
      throw routeError(
        'The route planner could not find a path forward. Try a different destination.',
        'ERR_VALHALLA_NO_ROUTE',
      );
    }

    const remainingKm = distanceMeters(current, to) / 1000;
    let probeKm = Math.min(
      MAX_DIRECT_KM,
      Math.max(MIN_PROBE_KM, TARGET_SECTION_KM / ratio),
      remainingKm,
    );
    let accepted = null;
    let lastError = null;
    const previousCoordinates =
      sections.length > 0 ? sections[sections.length - 1].result.coordinates : null;

    for (let attempt = 0; attempt < MAX_PROBE_ATTEMPTS; attempt += 1) {
      const candidate = interpolate(current, to, probeKm / remainingKm);

      try {
        const section = await requestRouteSection(current, candidate, { signal });

        if (previousCoordinates && isBacktracking(previousCoordinates, section.coordinates)) {
          const repaired = await repairBacktrackBoundary(sections, section, {
            signal,
            progress,
            onProgress,
          });

          if (repaired) {
            sections[sections.length - 1] = {
              ...sections[sections.length - 1],
              result: repaired.previous,
            };
            accepted = repaired.next;
            break;
          }

          lastError = routeError(
            'The route doubled back on itself at a section boundary.',
            'ERR_VALHALLA_BACKTRACK',
          );
          probeKm =
            attempt === 0
              ? Math.min(MAX_DIRECT_KM, probeKm / PROBE_SHRINK_FACTOR)
              : Math.max(MIN_PROBE_KM, probeKm * PROBE_SHRINK_FACTOR);
          continue;
        }

        accepted = section;
        break;
      } catch (error) {
        if (error.name === 'AbortError') {
          throw error;
        }

        lastError = error;

        if (
          [
            'ERR_VALHALLA_MAX_DISTANCE',
            'ERR_VALHALLA_SNAP',
            'ERR_VALHALLA_NO_ROUTE',
            'ERR_VALHALLA_FERRY_REQUIRED',
          ].includes(error.code)
        ) {
          probeKm = Math.max(MIN_PROBE_KM, probeKm * PROBE_SHRINK_FACTOR);
          continue;
        }

        throw error;
      }
    }

    if (!accepted) {
      throw (
        lastError ??
        routeError(
          'No walkable path was found for this section.',
          'ERR_VALHALLA_NO_ROUTE',
        )
      );
    }

    const previous = current;
    current = coordinateToLocation(
      accepted.coordinates[accepted.coordinates.length - 1],
    );

    const remainingAfterKm = distanceMeters(current, to) / 1000;
    if (remainingAfterKm >= remainingKm - 1) {
      throw routeError(
        'The route planner could not make progress toward the destination.',
        'ERR_VALHALLA_NO_ROUTE',
      );
    }

    const directKm = distanceMeters(previous, current) / 1000;
    const actualKm = accepted.distanceMiles * 1.609344;
    if (directKm > 1 && actualKm > 0) {
      ratio = ratio * 0.5 + (actualKm / directKm) * 0.5;
    }

    sections.push({ result: accepted, endsAtUserStop: false });
    progress.completed += 1;
    if (progress.completed > progress.total) {
      progress.total = progress.completed;
    }
    onProgress?.({ ...progress });
  }

  const finalSection = await requestRouteSection(current, to, { signal });
  sections.push({ result: finalSection, endsAtUserStop: true });
  progress.completed += 1;
  if (progress.completed > progress.total) {
    progress.total = progress.completed;
  }
  onProgress?.({ ...progress });

  return sections;
}

function assembleSections(sectionEntries) {
  const coordinates = [];
  let distanceMiles = 0;
  let durationSeconds = 0;
  const directions = [];

  sectionEntries.forEach((entry, index) => {
    const result = entry.result;
    appendCoordinates(coordinates, result.coordinates, {
      maxConnectionMeters: MAX_SECTION_CONNECTION_METERS,
    });
    distanceMiles += result.distanceMiles;
    durationSeconds += result.durationSeconds;

    const isFirst = index === 0;
    const isLast = index === sectionEntries.length - 1;

    result.directions.forEach((direction, directionIndex) => {
      const isLeadingStart =
        directionIndex === 0 && !isFirst && START_MANEUVER_TYPES.has(direction.type);
      const isTrailingArrival =
        directionIndex === result.directions.length - 1 &&
        !isLast &&
        !entry.endsAtUserStop &&
        ARRIVAL_MANEUVER_TYPES.has(direction.type);

      if (isLeadingStart || isTrailingArrival) {
        return;
      }

      directions.push({ ...direction, id: String(directions.length) });
    });
  });

  return { coordinates, distanceMiles, durationSeconds, directions };
}

function validateRouteGeometry(coordinates, stops) {
  // GeoJSON positions are [longitude, latitude].
  coordinates.forEach(([longitude, latitude]) => {
    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      Math.abs(longitude) > 180 ||
      Math.abs(latitude) > 90
    ) {
      throw routeError(
        'The walking route returned invalid coordinates.',
        'ERR_VALHALLA_GEOMETRY',
      );
    }
  });

  const first = coordinates[0];
  const last = coordinates[coordinates.length - 1];
  const start = stops[0];
  const end = stops[stops.length - 1];
  const startDistance = coordinateDistanceMeters(first, [
    start.longitude,
    start.latitude,
  ]);
  const endDistance = coordinateDistanceMeters(last, [
    end.longitude,
    end.latitude,
  ]);

  if (
    startDistance > MAX_ENDPOINT_SNAP_METERS ||
    endDistance > MAX_ENDPOINT_SNAP_METERS
  ) {
    throw routeError(
      'The walking route geometry does not match the selected locations.',
      'ERR_VALHALLA_GEOMETRY',
    );
  }
}

export async function getWalkingRoute(
  { start, destination, waypoints = [] },
  { signal, onProgress } = {},
) {
  const stops = [start, ...(Array.isArray(waypoints) ? waypoints : []), destination];

  if (stops.some((location) => !isValidLocation(location))) {
    throw new Error('Choose valid locations for every stop.');
  }

  const cacheKey = [
    'pedestrian-no-ferry',
    stops
      .map((stop) => `${stop.latitude.toFixed(6)},${stop.longitude.toFixed(6)}`)
      .join('|'),
  ].join('::');
  const cached = routeCache.get(cacheKey);

  if (cached) {
    return cached;
  }

  const totalDirectKm = stops.reduce(
    (total, stop, index) =>
      index === 0 ? 0 : total + distanceMeters(stops[index - 1], stop) / 1000,
    0,
  );
  const progress = {
    completed: 0,
    total: Math.max(1, Math.ceil(totalDirectKm / MAX_DIRECT_KM)),
  };
  onProgress?.({ ...progress });

  const sectionEntries = [];

  for (let index = 0; index < stops.length - 1; index += 1) {
    const legSections = await routeLeg(stops[index], stops[index + 1], {
      signal,
      progress,
      onProgress,
    });
    sectionEntries.push(...legSections);
  }

  const assembled = assembleSections(sectionEntries);

  if (assembled.coordinates.length < 2) {
    throw routeError(
      'The walking route returned no geometry.',
      'ERR_VALHALLA_EMPTY',
    );
  }

  validateRouteGeometry(assembled.coordinates, stops);

  const route = {
    geometry: {
      type: 'Feature',
      properties: { costing: WALKING_COSTING },
      geometry: {
        type: 'LineString',
        coordinates: assembled.coordinates,
      },
    },
    bounds: computeBounds(assembled.coordinates),
    stops: stops.map(({ latitude, longitude }) => ({ latitude, longitude })),
    distanceMiles: assembled.distanceMiles,
    durationSeconds: assembled.durationSeconds,
    directions: assembled.directions,
    sectionCount: progress.completed,
  };

  if (routeCache.size >= ROUTE_CACHE_LIMIT) {
    routeCache.delete(routeCache.keys().next().value);
  }
  routeCache.set(cacheKey, route);

  return route;
}
