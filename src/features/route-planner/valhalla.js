import { PRIMARY_ROUTING_PROVIDER } from './routingConfig';

/**
 * Valhalla pedestrian routing provider.
 *
 * Development uses the public FOSSGIS demo at valhalla1.openstreetmap.de.
 * It is a shared best-effort service, so requests stay user-triggered. Swap
 * this URL (or self-host Valhalla) without touching the UI.
 *
 * The public endpoint rejects requests whose direct path exceeds 100 km
 * ("Path distance exceeds the max distance limit: 100000 meters"), and
 * multiple locations do not bypass it. When ROUTE_CHUNKING_ENABLED is true,
 * long journeys are routed leg by leg, with each leg split adaptively:
 *
 * - The great-circle line to the leg destination is the coarse corridor.
 * - A probe point is placed along that corridor, but the accepted waypoint is
 *   the actual road coordinate returned by Valhalla for the section.
 * - The next section starts from that exact returned boundary.
 * - Spacing adapts using measured road distance, not straight-line distance.
 * - A failed probe is shrunk and retried for that section only.
 *
 * NOTE: Route chunking is temporarily disabled (ROUTE_CHUNKING_ENABLED =
 * false) while long journeys are evaluated as one continuous request. The
 * sectioned implementation is kept intact below so it can be restored.
 */
const VALHALLA_ROUTE_URL = 'https://valhalla1.openstreetmap.de/route';
const VALHALLA_LOCATE_URL = 'https://valhalla1.openstreetmap.de/locate';
const WALKING_COSTING = 'pedestrian';
// Flip back to true to restore the 100 km sectioned routing implementation.
const ROUTE_CHUNKING_ENABLED = false;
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
const MAX_FERRY_ATTEMPTS = 3;
const MAX_EXCLUSION_RINGS = 2;
const FERRY_COST_PENALTY = 43200;
const EXCLUSION_RING_RADIUS_DEGREES = 0.005;
const MAX_SNAP_RECOVERY_METERS = 1500;
const SHORE_PROBE_KM = 50;
const SHORE_MAX_STEPS = 6;
const SHORE_BRANCH_ATTEMPTS = 6;
const SHORE_MAX_REQUESTS = 60;
const SHORE_BEAM_WIDTH = 2;
const SHORE_CELL_DEGREES = 0.12;
const SHORE_ANGLES = [0, -30, 30, -60, 60, -90, 90];
const FERRY_UNAVAILABLE_MESSAGE =
  'A continuous land walking route is unavailable for this journey because it requires a ferry. Try adding a stop or choosing a different destination.';
const START_MANEUVER_TYPES = new Set([1, 2, 3]);
const ARRIVAL_MANEUVER_TYPES = new Set([4, 5, 6]);

// Each entry is the action for the next attempt after the current failure.
const RETRY_PLANS = {
  ERR_VALHALLA_MAX_DISTANCE: ['shrink', 'shrink', 'shrink'],
  ERR_VALHALLA_NO_ROUTE: ['lateral', 'lateralOpposite', 'shrink'],
  ERR_VALHALLA_FERRY_REQUIRED: ['shrink', 'shrink', 'shrink'],
  ERR_VALHALLA_TIMEOUT: ['same'],
  ERR_VALHALLA_NETWORK: ['same'],
};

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

function offsetProbe(base, from, to, offsetKm) {
  const metersPerDegreeLat = 111320;
  const metersPerDegreeLon =
    metersPerDegreeLat * Math.cos(toRadians(base.latitude));
  const dx = (to.longitude - from.longitude) * metersPerDegreeLon;
  const dy = (to.latitude - from.latitude) * metersPerDegreeLat;
  const length = Math.hypot(dx, dy) || 1;
  const perpendicularX = -dy / length;
  const perpendicularY = dx / length;

  return {
    latitude:
      base.latitude + (perpendicularY * offsetKm * 1000) / metersPerDegreeLat,
    longitude:
      base.longitude + (perpendicularX * offsetKm * 1000) / metersPerDegreeLon,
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
        beginShapeIndex: Number(maneuver.begin_shape_index) || 0,
        endShapeIndex: Number(maneuver.end_shape_index) || 0,
      }))
      .filter((direction) => Boolean(direction.instruction)),
  );
}

function isFerryDirection(direction) {
  return (
    direction.type === FERRY_MANEUVER_TYPE || direction.travelType === 'ferry'
  );
}

async function fetchValhalla(url, body, { signal } = {}) {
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
    response = await fetch(url, {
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

function buildSectionBody(
  from,
  to,
  { ferryCost = false, excludePolygons = [], costingOptions = null } = {},
) {
  const body = {
    locations: [
      { lat: from.latitude, lon: from.longitude, type: 'break' },
      { lat: to.latitude, lon: to.longitude, type: 'break' },
    ],
    costing: WALKING_COSTING,
    costing_options: {
      pedestrian: {
        ...(costingOptions ?? {}),
        use_ferry: 0.0,
        ...(ferryCost ? { ferry_cost: FERRY_COST_PENALTY } : {}),
      },
    },
    units: 'miles',
    language: 'en-US',
  };

  if (excludePolygons.length > 0) {
    body.exclude_polygons = excludePolygons;
  }

  return body;
}

function parseSectionPayload(payload) {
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

  return {
    coordinates,
    distanceMiles,
    durationSeconds,
    directions,
    ferryDirections,
    hasFerry: Boolean(trip.summary?.has_ferry) || ferryDirections.length > 0,
  };
}

function exclusionRingForFerry(ferryDirections, coordinates) {
  const ferry = ferryDirections.find(
    (direction) => direction.endShapeIndex > direction.beginShapeIndex,
  );

  if (!ferry) {
    return null;
  }

  const ferryCoordinates = coordinates.slice(
    ferry.beginShapeIndex,
    ferry.endShapeIndex + 1,
  );
  const midpoint = ferryCoordinates[Math.floor(ferryCoordinates.length / 2)];

  if (!midpoint) {
    return null;
  }

  const d = EXCLUSION_RING_RADIUS_DEGREES;
  const [longitude, latitude] = midpoint;

  return [
    [longitude - d, latitude - d],
    [longitude + d, latitude - d],
    [longitude + d, latitude + d],
    [longitude - d, latitude + d],
    [longitude - d, latitude - d],
  ];
}

async function requestValhallaSection(from, to, { signal, costingOptions = null } = {}) {
  const cacheKey = [
    'valhalla-pedestrian-no-ferry',
    JSON.stringify(costingOptions ?? {}),
    `${from.latitude.toFixed(6)},${from.longitude.toFixed(6)}`,
    `${to.latitude.toFixed(6)},${to.longitude.toFixed(6)}`,
  ].join('|');
  const cached = sectionCache.get(cacheKey);

  if (cached) {
    return cached;
  }

  const exclusionRings = [];
  let lastFerryDirections = [];
  let lastFerryResult = null;

  for (let attempt = 0; attempt < MAX_FERRY_ATTEMPTS; attempt += 1) {
    let payload;

    try {
      payload = await fetchValhalla(
        VALHALLA_ROUTE_URL,
        buildSectionBody(from, to, {
          ferryCost: attempt > 0,
          excludePolygons: exclusionRings,
          costingOptions,
        }),
        { signal },
      );
    } catch (error) {
      // Keep the ferry context when an exclusion retry dead-ends.
      if (
        attempt > 0 &&
        lastFerryResult &&
        ['ERR_VALHALLA_NO_ROUTE', 'ERR_VALHALLA_SNAP'].includes(error.code)
      ) {
        break;
      }
      throw error;
    }

    const parsed = parseSectionPayload(payload);

    if (!parsed.hasFerry) {
      const result = {
        coordinates: parsed.coordinates,
        distanceMiles: parsed.distanceMiles,
        durationSeconds: parsed.durationSeconds,
        directions: parsed.directions,
      };

      if (sectionCache.size >= SECTION_CACHE_LIMIT) {
        sectionCache.delete(sectionCache.keys().next().value);
      }
      sectionCache.set(cacheKey, result);

      return result;
    }

    lastFerryDirections = parsed.ferryDirections;
    lastFerryResult = parsed;

    if (exclusionRings.length >= MAX_EXCLUSION_RINGS) {
      break;
    }

    const ring = exclusionRingForFerry(parsed.ferryDirections, parsed.coordinates);

    if (!ring) {
      if (attempt > 0) {
        break;
      }
      continue;
    }

    exclusionRings.push(ring);
  }

  const error = routeError(
    FERRY_UNAVAILABLE_MESSAGE,
    'ERR_VALHALLA_FERRY_REQUIRED',
  );
  error.ferryDirections = lastFerryDirections;
  error.ferryRoute = lastFerryResult;
  throw error;
}

function buildWholeRouteBody(
  stops,
  { ferryCost = false, excludePolygons = [], costingOptions = null } = {},
) {
  const body = {
    locations: stops.map((stop) => ({
      lat: stop.latitude,
      lon: stop.longitude,
      type: 'break',
    })),
    costing: WALKING_COSTING,
    costing_options: {
      pedestrian: {
        ...(costingOptions ?? {}),
        use_ferry: 0.0,
        ...(ferryCost ? { ferry_cost: FERRY_COST_PENALTY } : {}),
      },
    },
    units: 'miles',
    language: 'en-US',
  };

  if (excludePolygons.length > 0) {
    body.exclude_polygons = excludePolygons;
  }

  return body;
}

/**
 * Single-request path used while route chunking is disabled.
 *
 * Sends the start, every stop, and the destination to Valhalla in one request
 * so the whole pedestrian route is calculated continuously. It deliberately
 * does not fall back to the sectioned implementation when the request fails.
 */
async function requestValhallaWholeRoute(
  stops,
  { signal, costingOptions = null } = {},
) {
  const exclusionRings = [];
  let lastFerryDirections = [];
  let lastFerryResult = null;

  for (let attempt = 0; attempt < MAX_FERRY_ATTEMPTS; attempt += 1) {
    let payload;

    try {
      payload = await fetchValhalla(
        VALHALLA_ROUTE_URL,
        buildWholeRouteBody(stops, {
          ferryCost: attempt > 0,
          excludePolygons: exclusionRings,
          costingOptions,
        }),
        { signal },
      );
    } catch (error) {
      // Keep the ferry context when an exclusion retry dead-ends.
      if (
        attempt > 0 &&
        lastFerryResult &&
        ['ERR_VALHALLA_NO_ROUTE', 'ERR_VALHALLA_SNAP'].includes(error.code)
      ) {
        break;
      }
      throw error;
    }

    const parsed = parseSectionPayload(payload);

    if (!parsed.hasFerry) {
      return {
        coordinates: parsed.coordinates,
        distanceMiles: parsed.distanceMiles,
        durationSeconds: parsed.durationSeconds,
        directions: parsed.directions,
        provider: 'valhalla',
      };
    }

    lastFerryDirections = parsed.ferryDirections;
    lastFerryResult = parsed;

    if (exclusionRings.length >= MAX_EXCLUSION_RINGS) {
      break;
    }

    const ring = exclusionRingForFerry(parsed.ferryDirections, parsed.coordinates);

    if (!ring) {
      if (attempt > 0) {
        break;
      }
      continue;
    }

    exclusionRings.push(ring);
  }

  const error = routeError(
    FERRY_UNAVAILABLE_MESSAGE,
    'ERR_VALHALLA_FERRY_REQUIRED',
  );
  error.ferryDirections = lastFerryDirections;
  error.ferryRoute = lastFerryResult;
  throw error;
}

/**
 * Provider-agnostic section request.
 *
 * ORS is primary when configured; Valhalla remains the fallback, including
 * for its /locate-based shoreline recovery. A ferry result from ORS falls
 * back to Valhalla rather than being returned to the caller.
 */
async function requestRouteSection(from, to, options = {}) {
  if (PRIMARY_ROUTING_PROVIDER === 'ors' && !options.requireValhalla) {
    const { requestOrsSection } = await import('./providers/orsProvider');

    try {
      return await requestOrsSection(from, to, options);
    } catch (error) {
      if (error.name === 'AbortError') {
        throw error;
      }

      try {
        const result = await requestValhallaSection(from, to, options);
        return { ...result, provider: 'valhalla', primaryError: error };
      } catch (valhallaError) {
        valhallaError.primaryError = error;
        throw valhallaError;
      }
    }
  }

  const result = await requestValhallaSection(from, to, options);
  return { ...result, provider: 'valhalla' };
}

async function locateNearbyEdge(location, { signal } = {}) {
  const payload = await fetchValhalla(
    VALHALLA_LOCATE_URL,
    {
      locations: [{ lat: location.latitude, lon: location.longitude }],
      costing: WALKING_COSTING,
    },
    { signal },
  );

  const edges = Array.isArray(payload) ? payload[0]?.edges ?? [] : [];
  let nearest = null;

  edges.forEach((edge) => {
    const snapped = {
      latitude: Number(edge.correlated_lat),
      longitude: Number(edge.correlated_lon),
    };

    if (!Number.isFinite(snapped.latitude) || !Number.isFinite(snapped.longitude)) {
      return;
    }

    const distance = distanceMeters(location, snapped);

    if (!nearest || distance < nearest.distanceMeters) {
      nearest = { ...snapped, distanceMeters: distance };
    }
  });

  return nearest;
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

function destinationPoint(location, bearingDegrees, distanceKm) {
  const angularDistance = (distanceKm * 1000) / EARTH_RADIUS_METERS;
  const bearing = toRadians(bearingDegrees);
  const latitude = toRadians(location.latitude);
  const longitude = toRadians(location.longitude);

  const nextLatitude = Math.asin(
    Math.sin(latitude) * Math.cos(angularDistance) +
      Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(bearing),
  );
  const nextLongitude =
    longitude +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latitude),
      Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(nextLatitude),
    );

  return {
    latitude: (nextLatitude * 180) / Math.PI,
    longitude: (((nextLongitude * 180) / Math.PI + 540) % 360) - 180,
  };
}

function shoreCellKey(location) {
  return `${Math.round(location.latitude / SHORE_CELL_DEGREES)}:${Math.round(
    location.longitude / SHORE_CELL_DEGREES,
  )}`;
}

async function requestShoreSection(from, to, { signal, counter, costingOptions = null }) {
  if (counter.count >= SHORE_MAX_REQUESTS) {
    return null;
  }
  counter.count += 1;

  const payload = await fetchValhalla(
    VALHALLA_ROUTE_URL,
    buildSectionBody(from, to, { costingOptions }),
    { signal },
  );
  const parsed = parseSectionPayload(payload);

  if (parsed.hasFerry) {
    const error = routeError(
      FERRY_UNAVAILABLE_MESSAGE,
      'ERR_VALHALLA_FERRY_REQUIRED',
    );
    error.ferryDirections = parsed.ferryDirections;
    throw error;
  }

  return {
    coordinates: parsed.coordinates,
    distanceMiles: parsed.distanceMiles,
    durationSeconds: parsed.durationSeconds,
    directions: parsed.directions,
    provider: 'valhalla',
  };
}

/**
 * Bounded shoreline walk used when the direct corridor is blocked by water.
 *
 * It keeps the confirmed land prefix up to the ferry boarding point, probes
 * rotated directions around the shore, records visited cells, and does the
 * same from the destination. The two networks are joined with a normal
 * pedestrian request; the destination-side chain is then re-routed forward so
 * every returned direction is in travel order.
 */
async function shoreEscape({
  from,
  to,
  ferryError,
  signal,
  progress,
  onProgress,
  costingOptions = null,
}) {
  const counter = { count: 0 };
  const forwardVisited = new Set();
  const backwardVisited = new Set();
  let forwardBeam = [{ frontier: from, sections: [] }];
  let backwardBeam = [{ frontier: to, frontiers: [to] }];

  const noteProgress = () => {
    progress.completed += 1;
    if (progress.completed > progress.total) {
      progress.total = progress.completed;
    }
    onProgress?.({ ...progress });
  };

  const trackedShoreSection = async (a, b) => {
    try {
      return await requestShoreSection(a, b, { signal, counter, costingOptions });
    } finally {
      noteProgress();
    }
  };

  forwardVisited.add(shoreCellKey(from));
  backwardVisited.add(shoreCellKey(to));

  const ferry = ferryError?.ferryRoute?.ferryDirections?.[0];
  const ferryCoordinates = ferryError?.ferryRoute?.coordinates;

  if (ferry && ferryCoordinates && ferry.beginShapeIndex > 0) {
    const landEnd = coordinateToLocation(ferryCoordinates[ferry.beginShapeIndex]);
    try {
      const prefix = await trackedShoreSection(from, landEnd);
      if (prefix) {
        const prefixFrontier = coordinateToLocation(
          prefix.coordinates[prefix.coordinates.length - 1],
        );
        forwardBeam = [{ frontier: prefixFrontier, sections: [prefix] }];
        forwardVisited.add(shoreCellKey(landEnd));
        forwardVisited.add(shoreCellKey(prefixFrontier));
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        throw error;
      }
    }
  }

  const tryConnect = async () => {
    const pairs = [];

    forwardBeam.forEach((forward) => {
      backwardBeam.forEach((backward) => {
        const gap = distanceMeters(forward.frontier, backward.frontier);
        if (gap <= MAX_DIRECT_KM * 1000) {
          pairs.push({ forward, backward, gap });
        }
      });
    });

    pairs.sort((a, b) => a.gap - b.gap);

    for (const pair of pairs.slice(0, 2)) {
      if (counter.count >= SHORE_MAX_REQUESTS) {
        return null;
      }

      let connection;
      try {
        connection = await trackedShoreSection(
          pair.forward.frontier,
          pair.backward.frontier,
        );
      } catch (error) {
        if (error.name === 'AbortError') {
          throw error;
        }
        continue;
      }
      if (!connection) {
        continue;
      }

      const backwardSections = [];
      const reversed = [...pair.backward.frontiers].reverse();
      let failed = false;

      for (let index = 0; index < reversed.length - 1; index += 1) {
        try {
          const section = await trackedShoreSection(
            reversed[index],
            reversed[index + 1],
          );
          if (!section) {
            failed = true;
            break;
          }
          backwardSections.push(section);
        } catch (error) {
          if (error.name === 'AbortError') {
            throw error;
          }
          failed = true;
          break;
        }
      }

      if (failed) {
        continue;
      }

      const all = [...pair.forward.sections, connection, ...backwardSections];
      return all.map((result, index) => ({
        result,
        endsAtUserStop: index === all.length - 1,
      }));
    }

    return null;
  };

  const expandBeam = async (beam, target, visited, isForward) => {
    const oppositeBeam = isForward ? backwardBeam : forwardBeam;
    const children = [];

    for (const node of beam) {
      const targetBearing = bearingBetween(
        [node.frontier.longitude, node.frontier.latitude],
        [target.longitude, target.latitude],
      );
      const candidates = SHORE_ANGLES.map((angle) => {
        const probe = destinationPoint(
          node.frontier,
          targetBearing + angle,
          SHORE_PROBE_KM,
        );
        return {
          probe,
          key: shoreCellKey(probe),
          distanceToOpposite: Math.min(
            ...oppositeBeam.map((other) =>
              distanceMeters(probe, other.frontier),
            ),
          ),
        };
      }).sort((a, b) => a.distanceToOpposite - b.distanceToOpposite);

      let branches = 0;

      for (const candidate of candidates.slice(0, SHORE_BRANCH_ATTEMPTS)) {
        if (branches >= 1) {
          break;
        }
        if (visited.has(candidate.key) || counter.count >= SHORE_MAX_REQUESTS) {
          continue;
        }
        visited.add(candidate.key);

        try {
          const section = await trackedShoreSection(
            node.frontier,
            candidate.probe,
          );
          if (!section) {
            break;
          }
          const nextFrontier = coordinateToLocation(
            section.coordinates[section.coordinates.length - 1],
          );
          visited.add(shoreCellKey(nextFrontier));
          children.push(
            isForward
              ? {
                  frontier: nextFrontier,
                  sections: [...node.sections, section],
                }
              : {
                  frontier: nextFrontier,
                  frontiers: [...node.frontiers, nextFrontier],
                },
          );
          branches += 1;
        } catch (error) {
          if (error.name === 'AbortError') {
            throw error;
          }
          if (
            ![
              'ERR_VALHALLA_FERRY_REQUIRED',
              'ERR_VALHALLA_SNAP',
              'ERR_VALHALLA_NO_ROUTE',
              'ERR_VALHALLA_MAX_DISTANCE',
            ].includes(error.code)
          ) {
            throw error;
          }
        }
      }
    }

    return children
      .map((child) => ({
        child,
        score: Math.min(
          ...oppositeBeam.map((other) =>
            distanceMeters(child.frontier, other.frontier),
          ),
        ),
      }))
      .sort((a, b) => a.score - b.score)
      .slice(0, SHORE_BEAM_WIDTH)
      .map((entry) => entry.child);
  };

  for (
    let step = 0;
    step < SHORE_MAX_STEPS && counter.count < SHORE_MAX_REQUESTS;
    step += 1
  ) {
    const nextForward = await expandBeam(forwardBeam, to, forwardVisited, true);
    if (nextForward.length > 0) {
      forwardBeam = nextForward;
    }

    const afterForward = await tryConnect();
    if (afterForward) {
      return afterForward;
    }

    const nextBackward = await expandBeam(
      backwardBeam,
      from,
      backwardVisited,
      false,
    );
    if (nextBackward.length > 0) {
      backwardBeam = nextBackward;
    }

    const afterBackward = await tryConnect();
    if (afterBackward) {
      return afterBackward;
    }

    if (nextForward.length === 0 && nextBackward.length === 0) {
      break;
    }
  }

  throw ferryError;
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

async function trackSectionRequest(from, to, { signal, progress, onProgress, costingOptions = null, requireValhalla = false }) {
  const result = await requestRouteSection(from, to, {
    signal,
    costingOptions,
    requireValhalla,
  });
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

async function routeFinalSectionWithSplit(
  from,
  to,
  { signal, progress, onProgress, costingOptions = null, requireValhalla = false },
  depth = 0,
) {
  try {
    const result = await requestRouteSection(from, to, {
      signal,
      costingOptions,
      requireValhalla,
    });
    progress.completed += 1;
    if (progress.completed > progress.total) {
      progress.total = progress.completed;
    }
    onProgress?.({ ...progress });
    return [{ result, endsAtUserStop: true }];
  } catch (error) {
    if (
      depth >= 2 ||
      !['ERR_VALHALLA_SNAP', 'ERR_VALHALLA_NO_ROUTE', 'ERR_VALHALLA_MAX_DISTANCE'].includes(
        error.code,
      ) ||
      distanceMeters(from, to) < 5000
    ) {
      throw error;
    }

    const midpoint = interpolate(from, to, 0.5);
    const first = await routeFinalSectionWithSplit(
      from,
      midpoint,
      { signal, progress, onProgress, costingOptions, requireValhalla },
      depth + 1,
    );
    const second = await routeFinalSectionWithSplit(
      midpoint,
      to,
      { signal, progress, onProgress, costingOptions, requireValhalla },
      depth + 1,
    );

    first[first.length - 1] = {
      ...first[first.length - 1],
      endsAtUserStop: false,
    };

    return [...first, ...second];
  }
}

async function routeLeg(
  from,
  to,
  { signal, progress, onProgress, costingOptions = null, requireValhalla = false },
) {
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
    let lateralKm = 0;
    let allowRepeat = false;
    let forcedCandidate = null;
    let snapLookupAttempted = false;
    const triedCandidates = new Set();
    const previousCoordinates =
      sections.length > 0 ? sections[sections.length - 1].result.coordinates : null;

    for (let attempt = 0; attempt < MAX_PROBE_ATTEMPTS; attempt += 1) {
      const base = interpolate(current, to, probeKm / remainingKm);
      const candidate =
        forcedCandidate ?? (lateralKm ? offsetProbe(base, current, to, lateralKm) : base);
      forcedCandidate = null;
      const candidateKey = `${candidate.latitude.toFixed(6)},${candidate.longitude.toFixed(6)}`;

      if (triedCandidates.has(candidateKey) && !allowRepeat) {
        break;
      }
      triedCandidates.add(candidateKey);
      allowRepeat = false;

      try {
        const section = await requestRouteSection(current, candidate, {
          signal,
          costingOptions,
          requireValhalla,
        });

        if (previousCoordinates && isBacktracking(previousCoordinates, section.coordinates)) {
          const repaired = await repairBacktrackBoundary(sections, section, {
            signal,
            progress,
            onProgress,
            costingOptions,
            requireValhalla,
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

        if (error.code === 'ERR_VALHALLA_SNAP') {
          if (snapLookupAttempted) {
            throw routeError(
              'No pedestrian-accessible path was found near an intermediate waypoint. Try a different start, destination, or add a stop.',
              'ERR_VALHALLA_SNAP_UNRECOVERABLE',
            );
          }

          snapLookupAttempted = true;

          let snapped = null;
          try {
            snapped = await locateNearbyEdge(candidate, { signal });
          } catch (locateError) {
            if (locateError.name === 'AbortError') {
              throw locateError;
            }
          }

          if (snapped && snapped.distanceMeters <= MAX_SNAP_RECOVERY_METERS) {
            const snappedKey = `${snapped.latitude.toFixed(6)},${snapped.longitude.toFixed(6)}`;
            if (snappedKey !== candidateKey && !triedCandidates.has(snappedKey)) {
              forcedCandidate = {
                latitude: snapped.latitude,
                longitude: snapped.longitude,
              };
              continue;
            }
          }

          throw routeError(
            snapped
              ? `No pedestrian-accessible path was found near an intermediate waypoint (nearest edge ${Math.round(
                  snapped.distanceMeters,
                )} m away). Try a different start, destination, or add a stop.`
              : 'No pedestrian-accessible path was found near an intermediate waypoint. Try a different start, destination, or add a stop.',
            'ERR_VALHALLA_SNAP_UNRECOVERABLE',
          );
        }

        const action = RETRY_PLANS[error.code]?.[attempt];

        if (!action) {
          break;
        }

        if (action === 'shrink') {
          probeKm = Math.max(MIN_PROBE_KM, probeKm * PROBE_SHRINK_FACTOR);
          lateralKm = 0;
        } else if (action === 'lateral' || action === 'lateralOpposite') {
          const offset = Math.min(6, Math.max(1, probeKm * 0.12));
          lateralKm = action === 'lateral' ? offset : -offset;
        } else if (action === 'same') {
          allowRepeat = true;
        }
      }
    }

    if (!accepted) {
      if (lastError?.code === 'ERR_VALHALLA_FERRY_REQUIRED') {
        const escaped = await shoreEscape({
          from: current,
          to,
          ferryError: lastError,
          signal,
          progress,
          onProgress,
          costingOptions,
        });
        sections.push(...escaped);
        return sections;
      }

      if (lastError?.code === 'ERR_VALHALLA_NO_ROUTE') {
        throw routeError(
          'The walking network appears disconnected between these stops. Try a different start, destination, or add a stop.',
          'ERR_VALHALLA_DISCONNECTED',
        );
      }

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

  let finalSections;

  try {
    finalSections = await routeFinalSectionWithSplit(current, to, {
      signal,
      progress,
      onProgress,
      costingOptions,
      requireValhalla,
    });
  } catch (error) {
    if (error.code === 'ERR_VALHALLA_NO_ROUTE') {
      throw routeError(
        'The walking network appears disconnected between these stops. Try a different start, destination, or add a stop.',
        'ERR_VALHALLA_DISCONNECTED',
      );
    }
    if (error.code === 'ERR_VALHALLA_SNAP') {
      throw routeError(
        'No pedestrian-accessible path was found near the destination. Choose a nearby location.',
        'ERR_VALHALLA_SNAP_UNRECOVERABLE',
      );
    }
    throw error;
  }

  sections.push(...finalSections);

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
  { signal, onProgress, costingOptions = null } = {},
) {
  const stops = [start, ...(Array.isArray(waypoints) ? waypoints : []), destination];

  if (stops.some((location) => !isValidLocation(location))) {
    throw new Error('Choose valid locations for every stop.');
  }

  const requireValhalla = Boolean(
    costingOptions && Object.keys(costingOptions).length > 0,
  );
  const costingKey = JSON.stringify(costingOptions ?? {});
  const stopsKey = stops
    .map((stop) => `${stop.latitude.toFixed(6)},${stop.longitude.toFixed(6)}`)
    .join('|');
  const cacheKey = `${PRIMARY_ROUTING_PROVIDER}::${costingKey}::${stopsKey}`;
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
    total: ROUTE_CHUNKING_ENABLED
      ? Math.max(1, Math.ceil(totalDirectKm / MAX_DIRECT_KM))
      : 1,
  };
  onProgress?.({ ...progress });

  const sectionEntries = [];

  if (ROUTE_CHUNKING_ENABLED) {
    for (let index = 0; index < stops.length - 1; index += 1) {
      const legSections = await routeLeg(stops[index], stops[index + 1], {
        signal,
        progress,
        onProgress,
        costingOptions,
        requireValhalla,
      });
      sectionEntries.push(...legSections);
    }
  } else {
    // One continuous request for the whole route. A failure is surfaced to
    // the caller instead of being retried as multiple connected sections.
    const result = await requestValhallaWholeRoute(stops, {
      signal,
      costingOptions,
    });
    progress.completed = 1;
    onProgress?.({ ...progress });
    sectionEntries.push({ result, endsAtUserStop: true });
  }

  const assembled = assembleSections(sectionEntries);

  if (assembled.coordinates.length < 2) {
    throw routeError(
      'The walking route returned no geometry.',
      'ERR_VALHALLA_EMPTY',
    );
  }

  validateRouteGeometry(assembled.coordinates, stops);

  const providers = new Set(
    sectionEntries.map((entry) => entry.result.provider ?? 'valhalla'),
  );
  const provider = providers.size === 1 ? [...providers][0] : 'mixed';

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
    provider,
  };

  // Never cache a mixed-provider route under a single provider key.
  if (provider !== 'mixed') {
    const resultKey = `${provider}::${costingKey}::${stopsKey}`;
    if (routeCache.size >= ROUTE_CACHE_LIMIT) {
      routeCache.delete(routeCache.keys().next().value);
    }
    routeCache.set(resultKey, route);
  }

  return route;
}
