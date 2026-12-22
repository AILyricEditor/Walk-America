/**
 * Geocoding provider for the Route Planner.
 *
 * Uses Photon (https://photon.komoot.io), a free OpenStreetMap-based geocoder
 * with no API key. Requests are limited to explicit searches by the UI's
 * debounce and short queries are rejected; results are cached here and by
 * React Query. Keep provider-specific code in this module so it can be
 * replaced without touching the UI.
 */
const PHOTON_URL = 'https://photon.komoot.io/api/';
const PHOTON_REVERSE_URL = 'https://photon.komoot.io/reverse';
const MIN_QUERY_LENGTH = 3;
const RESULT_LIMIT = 5;
const CACHE_LIMIT = 50;

const cache = new Map();

function buildUrl(query) {
  return `${PHOTON_URL}?q=${encodeURIComponent(query)}&limit=${RESULT_LIMIT}&lang=en`;
}

function toCoordinate(value) {
  const coordinate = Number(value);
  return Number.isFinite(coordinate) ? coordinate : null;
}

function normalizeFeature(feature, index) {
  const coordinates = feature?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return null;
  }

  const longitude = toCoordinate(coordinates[0]);
  const latitude = toCoordinate(coordinates[1]);

  if (
    latitude === null ||
    longitude === null ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  const properties = feature.properties ?? {};
  const street = [properties.housenumber, properties.street].filter(Boolean).join(' ');
  const name =
    properties.name || street || properties.city || properties.state || 'Unnamed place';

  const description = [
    name === street ? null : street,
    properties.city,
    properties.state,
    properties.country,
  ]
    .filter(Boolean)
    .filter((part, position, parts) => parts.indexOf(part) === position)
    .join(', ');

  return {
    id: `${properties.osm_type ?? 'feature'}-${properties.osm_id ?? index}`,
    name,
    description,
    latitude,
    longitude,
  };
}

export async function searchLocations(query, { signal } = {}) {
  const trimmed = query.trim();

  if (trimmed.length < MIN_QUERY_LENGTH) {
    return [];
  }

  const cacheKey = trimmed.toLowerCase();
  if (cache.has(cacheKey)) {
    return cache.get(cacheKey);
  }

  let response;

  try {
    response = await fetch(buildUrl(trimmed), {
      signal,
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    throw new Error('Could not reach the location search service. Check your connection.');
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Location search is busy. Try again in a moment.');
    }
    throw new Error(`Location search failed (${response.status}).`);
  }

  const payload = await response.json();
  const seen = new Set();
  const results = Array.isArray(payload?.features)
    ? payload.features
        .map(normalizeFeature)
        .filter((result) => {
          if (!result || seen.has(result.id)) {
            return false;
          }
          seen.add(result.id);
          return true;
        })
    : [];

  if (cache.size >= CACHE_LIMIT) {
    cache.delete(cache.keys().next().value);
  }
  cache.set(cacheKey, results);

  return results;
}

function pickMunicipality(properties) {
  return (
    properties.municipality ||
    properties.city ||
    properties.town ||
    properties.village ||
    properties.hamlet ||
    properties.locality ||
    properties.borough ||
    properties.suburb ||
    null
  );
}

const POI_KEYS = new Set([
  'amenity',
  'shop',
  'tourism',
  'office',
  'building',
  'leisure',
  'historic',
  'healthcare',
  'craft',
  'club',
]);

function isPoi(properties) {
  return Boolean(properties.name) && POI_KEYS.has(properties.osm_key);
}

/**
 * Resolves the municipality for a dragged marker.
 *
 * Returns the input coordinates unchanged - the map marker must stay exactly
 * where the user dropped it, even though Photon returns a place geometry.
 */
export async function reverseGeocode({ latitude, longitude }, { signal } = {}) {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error('Invalid coordinates for reverse geocoding.');
  }

  const response = await fetch(
    `${PHOTON_REVERSE_URL}?lat=${latitude}&lon=${longitude}&limit=1&lang=en`,
    {
      signal,
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Location lookup failed (${response.status}).`);
  }

  const payload = await response.json();
  const feature = payload?.features?.[0];

  if (!feature) {
    throw new Error('No location found for this point.');
  }

  const properties = feature.properties ?? {};
  const municipality = pickMunicipality(properties);
  const streetAddress =
    [properties.housenumber, properties.street].filter(Boolean).join(' ') ||
    properties.street ||
    null;
  const poiName = isPoi(properties) ? properties.name : null;
  const name =
    poiName ||
    streetAddress ||
    municipality ||
    properties.county ||
    properties.state ||
    properties.country ||
    properties.name;

  if (!name) {
    throw new Error('No location found for this point.');
  }

  const descriptionParts = [];

  if (poiName) {
    if (streetAddress) {
      descriptionParts.push(streetAddress);
    }
    if (municipality) {
      descriptionParts.push(municipality);
    }
  } else if (streetAddress && municipality) {
    descriptionParts.push(municipality);
  }

  descriptionParts.push(properties.state, properties.country);

  return {
    name,
    description: [...new Set(descriptionParts.filter(Boolean))].join(', '),
    latitude,
    longitude,
  };
}
