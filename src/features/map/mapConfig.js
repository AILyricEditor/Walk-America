import { colors } from '../../theme/colors';

/**
 * Shared map data and basemap configuration, independent of the renderer.
 *
 * These values are consumed by the MapLibre GL JS web renderer and by the
 * WebView renderer used on Android. A future native MapLibre RN renderer can
 * reuse them unchanged.
 */

// Covers the continental US with a little breathing room around the coasts.
export const DEFAULT_MAP_BOUNDS = [-125.5, 31.5, -66.5, 49.5];

// Keep in sync with the maplibre-gl version in package.json.
export const MAPLIBRE_GL_VERSION = '6.21.0';

export const DEFAULT_BASEMAP_ID = 'osm';

/**
 * Basemap catalogue.
 *
 * The street basemap is Stadia Maps' Alidade Smooth Dark vector style, used by
 * MapLibre on web and Android. Satellite remains an Esri World Imagery raster
 * layer.
 *
 * Stadia authenticates browser requests by domain (no key in the URL) and
 * native/non-browser requests by API key. Set EXPO_PUBLIC_STADIA_API_KEY for
 * Android or any context without a registered web domain. It is a public
 * client key, not a private secret.
 * https://docs.stadiamaps.com/authentication/
 */
const STADIA_API_KEY = process.env.EXPO_PUBLIC_STADIA_API_KEY?.trim() ?? '';
const STADIA_STYLE_URL =
  'https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json';
const STADIA_AUTH_QUERY = STADIA_API_KEY
  ? `?api_key=${encodeURIComponent(STADIA_API_KEY)}`
  : '';
const STADIA_PREVIEW_TILES = [
  `https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}.png${STADIA_AUTH_QUERY}`,
];
const STADIA_ATTRIBUTION =
  '© Stadia Maps © OpenMapTiles © OpenStreetMap contributors';

export const ALIDADE_SMOOTH_DARK_STYLE_URL = `${STADIA_STYLE_URL}${STADIA_AUTH_QUERY}`;

/** Provider serving the street basemap (for attribution/comments). */
export const DARK_BASEMAP_PROVIDER = 'Stadia Maps';

export const DARK_BASEMAP_STYLE_URL = ALIDADE_SMOOTH_DARK_STYLE_URL;

export const BASEMAPS = {
  osm: {
    id: 'osm',
    label: 'Street',
    layerId: 'basemap-osm',
    styleUrl: ALIDADE_SMOOTH_DARK_STYLE_URL,
    previewTiles: STADIA_PREVIEW_TILES,
    attribution: STADIA_ATTRIBUTION,
  },
  satellite: {
    id: 'satellite',
    label: 'Satellite',
    layerId: 'basemap-satellite',
    source: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    },
  },
  dark: {
    id: 'dark',
    label: 'Dark Street',
    layerId: 'basemap-dark',
    styleUrl: ALIDADE_SMOOTH_DARK_STYLE_URL,
    previewTiles: STADIA_PREVIEW_TILES,
    attribution: STADIA_ATTRIBUTION,
  },
};

// Only the manually selectable basemaps. 'dark' follows the app theme instead.
export const BASEMAP_OPTIONS = [BASEMAPS.osm, BASEMAPS.satellite];

/**
 * Maps the user's basemap selection to the basemap actually shown. The Street
 * selection resolves to the dark alias in dark mode; both entries now point at
 * Alidade Smooth Dark, so the visible style is the same in either theme.
 * Satellite is unaffected.
 */
export function resolveEffectiveBasemapId(selectedBasemapId, themeMode) {
  const selected = BASEMAPS[selectedBasemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];

  if (selected.id === DEFAULT_BASEMAP_ID && themeMode === 'dark') {
    return 'dark';
  }

  return selected.id;
}

// Fixed tile (San Francisco, zoom 12) used for the map-style preview images.
const PREVIEW_TILE = { z: 12, x: 655, y: 1583 };

/** A raster tile URL that previews the given basemap. */
export function basemapPreviewUrl(basemapId) {
  const template =
    BASEMAPS[basemapId]?.previewTiles?.[0] ??
    BASEMAPS[basemapId]?.source?.tiles?.[0];

  if (!template) {
    return null;
  }

  return template
    .replace('{z}', String(PREVIEW_TILE.z))
    .replace('{x}', String(PREVIEW_TILE.x))
    .replace('{y}', String(PREVIEW_TILE.y));
}

export const USER_LOCATION_SOURCE_ID = 'user-location';
export const USER_LOCATION_ACCURACY_LAYER_ID = 'user-location-accuracy';
export const USER_LOCATION_LAYER_ID = 'user-location-dot';

export const START_END_CONNECTOR_SOURCE_ID = 'start-end-connector';
export const START_END_CONNECTOR_LAYER_ID = 'start-end-connector-line';

// Basemap layers are inserted below this layer so overlays stay on top.
export const BASEMAP_ANCHOR_LAYER_ID = START_END_CONNECTOR_LAYER_ID;

export const WALKING_ROUTE_SOURCE_ID = 'walking-route';
export const WALKING_ROUTE_CASING_LAYER_ID = 'walking-route-casing';
export const WALKING_ROUTE_LAYER_ID = 'walking-route-line';
export const WALKING_ENDPOINTS_SOURCE_ID = 'walking-route-endpoints';
export const WALKING_START_LAYER_ID = 'walking-route-start';
export const WALKING_WAYPOINT_LAYER_ID = 'walking-route-waypoint';
export const WALKING_END_LAYER_ID = 'walking-route-end';

// Started-journey progress overlay. One GeoJSON source holds the three
// sections (filtered by `kind`) and a second holds the current position.
export const JOURNEY_PROGRESS_SOURCE_ID = 'journey-progress';
export const JOURNEY_PROGRESS_REMAINING_LAYER_ID = 'journey-progress-remaining';
export const JOURNEY_PROGRESS_COMPLETED_LAYER_ID = 'journey-progress-completed';
export const JOURNEY_PROGRESS_TODAY_SOURCE_ID = 'journey-progress-today';
export const JOURNEY_PROGRESS_TODAY_LAYER_ID = 'journey-progress-today';
export const JOURNEY_PROGRESS_START_LAYER_ID = 'journey-progress-start';
export const JOURNEY_PROGRESS_FINISH_LAYER_ID = 'journey-progress-finish';
export const JOURNEY_PROGRESS_POSITION_SOURCE_ID = 'journey-progress-position';
export const JOURNEY_PROGRESS_POSITION_LAYER_ID = 'journey-progress-position';
export const JOURNEY_PROGRESS_POSITION_INNER_LAYER_ID =
  'journey-progress-position-inner';
export const JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID =
  'journey-progress-position-halo';

/** Route track color for routes with no progress data (e.g. import preview). */
export const ROUTE_TRACK_COLOR = '#A5BCE9';

/** Exact section colors requested for started routes. */
export const JOURNEY_PROGRESS_COLORS = {
  completed: '#16A34A',
  today: '#3B82F6',
  remaining: colors.textDisabled,
};

export const EDITABLE_MARKER_STYLE = {
  startColor: '#16A34A',
  endColor: colors.error,
  pendingColor: colors.textMuted,
  waypointColor: '#0072A3',
  strokeColor: '#FFFFFF',
  size: 20,
  strokeWidth: 2,
};

export function walkingRouteEndpoints(
  stops = [],
  { includeStart = true, includeEnd = true } = {},
) {
  const features = [];

  stops.forEach((stop, index) => {
    const kind =
      index === 0 ? 'start' : index === stops.length - 1 ? 'end' : 'waypoint';

    if ((kind === 'start' && !includeStart) || (kind === 'end' && !includeEnd)) {
      return;
    }

    features.push({
      type: 'Feature',
      properties: { kind },
      geometry: {
        type: 'Point',
        coordinates: [stop.longitude, stop.latitude],
      },
    });
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

export function userLocationFeature(location) {
  return {
    type: 'FeatureCollection',
    features: location
      ? [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Point',
              coordinates: [location.longitude, location.latitude],
            },
          },
        ]
      : [],
  };
}

export function emptyWalkingRoute() {
  return {
    type: 'FeatureCollection',
    features: [],
  };
}

/** Dashed connector through the selected stops, in travel order. */
export function stopsConnector(stops = []) {
  const coordinates = stops
    .filter(Boolean)
    .map((stop) => [stop.longitude, stop.latitude]);

  if (coordinates.length < 2) {
    return emptyWalkingRoute();
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates,
    },
  };
}

function progressLine(kind, coordinates) {
  return {
    type: 'Feature',
    properties: { kind },
    geometry: {
      type: 'LineString',
      coordinates,
    },
  };
}

export function journeyPositionData(coordinate) {
  return {
    type: 'FeatureCollection',
    features: coordinate
      ? [
          {
            type: 'Feature',
            properties: {},
            geometry: { type: 'Point', coordinates: coordinate },
          },
        ]
      : [],
  };
}

/**
 * The full route in travel order, rebuilt from the drawn sections. Used by
 * the renderers to animate the marker along the actual polyline.
 */
export function journeyPathFromProgress(progressData) {
  const lineFor = (kind) =>
    progressData?.route?.features?.find(
      (feature) => feature.properties?.kind === kind,
    )?.geometry?.coordinates ?? [];
  const completed = lineFor('completed');
  const remaining = lineFor('remaining');

  if (!completed.length) {
    return remaining;
  }

  // `remaining` starts exactly where `completed` ends; skip the shared vertex.
  return [...completed, ...remaining.slice(1)];
}

/** The animated blue "today" line, kept in its own map source. */
export function journeyTodayData(coordinates = []) {
  return {
    type: 'FeatureCollection',
    features: coordinates.length > 1 ? [progressLine('today', coordinates)] : [],
  };
}

/**
 * MapLibre data for a started journey: the completed and remaining sections
 * plus the current-position point and small start/finish points. Today's
 * portion is separate (`today`) so it can be animated on its own.
 */
export function journeyProgressData(progress) {
  const segments = progress?.segments ?? {};
  const remaining = segments.remaining ?? [];
  const completed = segments.completed ?? [];
  const today = segments.today ?? [];
  const features = [];

  if (remaining.length > 1) {
    features.push(progressLine('remaining', remaining));
  }

  if (completed.length > 1) {
    features.push(progressLine('completed', completed));
  }

  // The start is the first drawn section's head; the finish is the last
  // drawn section's tail, so both survive every combination of empty slices.
  const startCoordinate =
    completed[0] ?? remaining[0] ?? today[0] ?? null;
  const finishList = remaining.length
    ? remaining
    : completed.length
      ? completed
      : today;
  const finishCoordinate = finishList[finishList.length - 1] ?? null;

  [
    ['start', startCoordinate],
    ['finish', finishCoordinate],
  ].forEach(([kind, coordinate]) => {
    if (coordinate) {
      features.push({
        type: 'Feature',
        properties: { kind },
        geometry: { type: 'Point', coordinates: coordinate },
      });
    }
  });

  const routeMeters = Number(progress?.routeMeters);
  const positionMeters = Number(progress?.positionMeters);
  const todayMeters = Number(progress?.todayMeters);
  const hasRoute = Number.isFinite(routeMeters) && routeMeters > 0;
  const positionFraction =
    hasRoute && Number.isFinite(positionMeters)
      ? Math.min(Math.max(positionMeters / routeMeters, 0), 1)
      : 0;
  const todayFraction =
    hasRoute && Number.isFinite(todayMeters)
      ? Math.min(Math.max(todayMeters / routeMeters, 0), positionFraction)
      : 0;

  return {
    route: {
      type: 'FeatureCollection',
      features,
    },
    today: journeyTodayData(today),
    position: journeyPositionData(progress?.position),
    positionFraction,
    todayStartFraction: Math.max(positionFraction - todayFraction, 0),
  };
}

function boundsForCoordinates(coordinates = []) {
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

  if (!Number.isFinite(west) || !Number.isFinite(south)) {
    return null;
  }

  return [
    [west, south],
    [east, north],
  ];
}

/**
 * Bounds for zooming to today's blue progress: centered on the player
 * (current position) with the full today segment visible. The symmetric
 * extent means the segment spans about half the viewport from the center to
 * the edge, while fit padding keeps it away from the screen edges.
 */
export function todayProgressBounds(progress) {
  const today = progress?.segments?.today ?? [];
  const todaySteps = Number(progress?.todaySteps);
  const hasTodaySteps = Number.isFinite(todaySteps)
    ? todaySteps > 0
    : today.length > 1;

  if (!hasTodaySteps || today.length < 2) {
    return null;
  }

  const position = progress?.position ?? today[today.length - 1];
  if (
    !Array.isArray(position) ||
    !Number.isFinite(position[0]) ||
    !Number.isFinite(position[1])
  ) {
    return boundsForCoordinates(today);
  }

  const [lng, lat] = position;
  let maxLng = 0;
  let maxLat = 0;

  today.forEach(([tLng, tLat]) => {
    if (!Number.isFinite(tLng) || !Number.isFinite(tLat)) {
      return;
    }
    maxLng = Math.max(maxLng, Math.abs(tLng - lng));
    maxLat = Math.max(maxLat, Math.abs(tLat - lat));
  });

  // Avoid an extreme zoom when today's segment is very short.
  const minExtent = 0.0005;
  maxLng = Math.max(maxLng, minExtent);
  maxLat = Math.max(maxLat, minExtent);

  return [
    [lng - maxLng, lat - maxLat],
    [lng + maxLng, lat + maxLat],
  ];
}

function lineCoordinates(feature) {
  const geometry = feature?.geometry;

  if (geometry?.type === 'LineString') {
    return geometry.coordinates ?? [];
  }

  if (geometry?.type === 'MultiLineString') {
    return (geometry.coordinates ?? []).flat();
  }

  return [];
}

/**
 * Merges several route objects into one GeoJSON source so a single MapLibre
 * route layer can display them all.
 */
export function combineRouteGeometries(routes = []) {
  const features = [];

  routes.forEach((route) => {
    const geometry = route?.geometry;

    if (!geometry) {
      return;
    }

    if (geometry.type === 'FeatureCollection') {
      features.push(...(geometry.features ?? []));
    } else if (geometry.type === 'Feature') {
      features.push(geometry);
    } else if (geometry.type) {
      features.push({ type: 'Feature', properties: {}, geometry });
    }
  });

  if (!features.length) {
    return null;
  }

  const coordinates = features.flatMap(lineCoordinates);

  return {
    geometry: { type: 'FeatureCollection', features },
    bounds: boundsForCoordinates(coordinates),
    stops: [],
    distanceMiles: 0,
    durationSeconds: 0,
    directions: [],
  };
}

/** A representative point on a route, used to anchor its map tooltip. */
export function routeLabelCoordinate(route) {
  const geometry = route?.geometry;
  const features =
    geometry?.type === 'FeatureCollection'
      ? geometry.features ?? []
      : geometry
        ? [geometry]
        : [];
  let longest = [];

  features.forEach((feature) => {
    const shape = feature?.geometry ?? feature;
    const lines =
      shape?.type === 'LineString'
        ? [shape.coordinates ?? []]
        : shape?.type === 'MultiLineString'
          ? shape.coordinates ?? []
          : [];

    lines.forEach((line) => {
      if ((line?.length ?? 0) > longest.length) {
        longest = line;
      }
    });
  });

  if (!longest.length) {
    return null;
  }

  return longest[Math.floor(longest.length / 2)];
}

/**
 * Bounds the journey map should frame:
 * - today's walked portion when there is activity today,
 * - otherwise the completed (green) portion,
 * - otherwise null so the caller falls back to the full route bounds.
 */
export function progressFocusBounds(progress) {
  const todayBounds = todayProgressBounds(progress);

  if (todayBounds) {
    return todayBounds;
  }

  const completed = progress?.segments?.completed ?? [];

  if (completed.length > 1) {
    return boundsForCoordinates(completed);
  }

  return null;
}

export function buildMapStyle(basemapId = 'satellite') {
  // Raster basemaps only; the street basemap is an external vector style and
  // is loaded by URL. Fall back to satellite when asked for a local style.
  const requested = BASEMAPS[basemapId];
  const basemap = requested?.source ? requested : BASEMAPS.satellite;

  return {
    version: 8,
    name: `Walk Across America - ${basemap.label}`,
    sources: {
      [basemap.id]: basemap.source,
      [START_END_CONNECTOR_SOURCE_ID]: {
        type: 'geojson',
        data: emptyWalkingRoute(),
      },
      [USER_LOCATION_SOURCE_ID]: {
        type: 'geojson',
        data: userLocationFeature(),
      },
      [WALKING_ROUTE_SOURCE_ID]: {
        type: 'geojson',
        data: emptyWalkingRoute(),
      },
      [WALKING_ENDPOINTS_SOURCE_ID]: {
        type: 'geojson',
        data: emptyWalkingRoute(),
      },
      [JOURNEY_PROGRESS_SOURCE_ID]: {
        type: 'geojson',
        data: emptyWalkingRoute(),
      },
      [JOURNEY_PROGRESS_TODAY_SOURCE_ID]: {
        type: 'geojson',
        data: emptyWalkingRoute(),
      },
      [JOURNEY_PROGRESS_POSITION_SOURCE_ID]: {
        type: 'geojson',
        data: emptyWalkingRoute(),
      },
    },
    layers: [
      {
        id: basemap.layerId,
        type: 'raster',
        source: basemap.id,
      },
      {
        id: START_END_CONNECTOR_LAYER_ID,
        type: 'line',
        source: START_END_CONNECTOR_SOURCE_ID,
        paint: {
          'line-color': colors.primary,
          'line-width': 4,
          'line-dasharray': [2, 2],
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      },
      {
        id: WALKING_ROUTE_CASING_LAYER_ID,
        type: 'line',
        source: WALKING_ROUTE_SOURCE_ID,
        paint: {
          'line-color': colors.surface,
          'line-width': 8,
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      },
      {
        id: WALKING_ROUTE_LAYER_ID,
        type: 'line',
        source: WALKING_ROUTE_SOURCE_ID,
        paint: {
          'line-color': ROUTE_TRACK_COLOR,
          'line-width': 5,
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      },
      {
        id: WALKING_START_LAYER_ID,
        type: 'circle',
        source: WALKING_ENDPOINTS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'start'],
        paint: {
          'circle-radius': 8,
          'circle-color': colors.primary,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 3,
        },
      },
      {
        id: WALKING_WAYPOINT_LAYER_ID,
        type: 'circle',
        source: WALKING_ENDPOINTS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'waypoint'],
        paint: {
          'circle-radius': 6,
          'circle-color': colors.primaryHighlight,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 2,
        },
      },
      {
        id: WALKING_END_LAYER_ID,
        type: 'circle',
        source: WALKING_ENDPOINTS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'end'],
        paint: {
          'circle-radius': 9,
          'circle-color': colors.error,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 3,
        },
      },
      {
        id: JOURNEY_PROGRESS_REMAINING_LAYER_ID,
        type: 'line',
        source: JOURNEY_PROGRESS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'remaining'],
        paint: {
          'line-color': JOURNEY_PROGRESS_COLORS.remaining,
          'line-width': 5,
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      },
      {
        id: JOURNEY_PROGRESS_COMPLETED_LAYER_ID,
        type: 'line',
        source: JOURNEY_PROGRESS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'completed'],
        paint: {
          'line-color': JOURNEY_PROGRESS_COLORS.completed,
          'line-width': 5,
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      },
      {
        id: JOURNEY_PROGRESS_TODAY_LAYER_ID,
        type: 'line',
        source: JOURNEY_PROGRESS_TODAY_SOURCE_ID,
        paint: {
          'line-color': JOURNEY_PROGRESS_COLORS.today,
          'line-width': 6,
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      },
      {
        id: JOURNEY_PROGRESS_START_LAYER_ID,
        type: 'circle',
        source: JOURNEY_PROGRESS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'start'],
        paint: {
          'circle-radius': 5,
          'circle-color': JOURNEY_PROGRESS_COLORS.completed,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 2,
        },
      },
      {
        id: JOURNEY_PROGRESS_FINISH_LAYER_ID,
        type: 'circle',
        source: JOURNEY_PROGRESS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'finish'],
        paint: {
          'circle-radius': 5,
          'circle-color': colors.error,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 2,
        },
      },
      {
        id: JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
        type: 'circle',
        source: JOURNEY_PROGRESS_POSITION_SOURCE_ID,
        paint: {
          'circle-radius': 10,
          'circle-color': JOURNEY_PROGRESS_COLORS.today,
          'circle-opacity': 0.22,
          'circle-stroke-color': JOURNEY_PROGRESS_COLORS.today,
          'circle-stroke-opacity': 0.18,
          'circle-stroke-width': 1,
        },
      },
      {
        id: JOURNEY_PROGRESS_POSITION_LAYER_ID,
        type: 'circle',
        source: JOURNEY_PROGRESS_POSITION_SOURCE_ID,
        paint: {
          'circle-radius': 9,
          'circle-color': colors.surface,
          'circle-stroke-color': JOURNEY_PROGRESS_COLORS.today,
          'circle-stroke-width': 3,
        },
      },
      {
        id: JOURNEY_PROGRESS_POSITION_INNER_LAYER_ID,
        type: 'circle',
        source: JOURNEY_PROGRESS_POSITION_SOURCE_ID,
        paint: {
          'circle-radius': 4,
          'circle-color': JOURNEY_PROGRESS_COLORS.today,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 1.5,
        },
      },
      {
        id: USER_LOCATION_ACCURACY_LAYER_ID,
        type: 'circle',
        source: USER_LOCATION_SOURCE_ID,
        paint: {
          'circle-radius': 18,
          'circle-color': colors.primary,
          'circle-opacity': 0.15,
        },
      },
      {
        id: USER_LOCATION_LAYER_ID,
        type: 'circle',
        source: USER_LOCATION_SOURCE_ID,
        paint: {
          'circle-radius': 8,
          'circle-color': colors.primary,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 3,
        },
      },
    ],
  };
}

/**
 * The MapLibre style to load for a basemap: an external style URL for basemaps
 * that carry one (the street basemap), otherwise the internally built raster
 * style.
 */
export function basemapStyle(basemapId = DEFAULT_BASEMAP_ID) {
  const basemap = BASEMAPS[basemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];

  return basemap.styleUrl ?? buildMapStyle(basemap.id);
}

/**
 * The journey overlay sources/layers from the standard style, without its
 * basemap. Renderers re-add these on top of an external basemap style after
 * `setStyle` replaces the whole style document.
 */
export function buildOverlayStyle() {
  // Use a raster template so the overlay sources/layers are independent of
  // which external vector style is currently loaded.
  const style = buildMapStyle('satellite');
  const sources = { ...style.sources };

  delete sources.satellite;

  return { sources, layers: style.layers.slice(1) };
}
