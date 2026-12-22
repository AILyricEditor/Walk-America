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
 * Basemap catalogue. Raster entries are renderer-agnostic MapLibre source data:
 * - osm: OpenStreetMap raster tiles (default street map in light mode).
 * - satellite: Esri World Imagery raster tiles.
 * - dark: MapTiler Streets Dark vector style on OpenStreetMap data, used as
 *   the street map while the app is in dark mode. It is a full external
 *   MapLibre style (`styleUrl`), not a raster source, so it is excluded from
 *   BASEMAP_OPTIONS (the manual Street/Satellite selector). MapTiler needs a
 *   free API key (EXPO_PUBLIC_MAPTILER_API_KEY); until one is configured the
 *   higher-contrast CARTO Dark Matter style is used instead.
 */
const MAPTILER_API_KEY = process.env.EXPO_PUBLIC_MAPTILER_API_KEY?.trim() ?? '';

export const CARTO_DARK_FALLBACK_STYLE_URL =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

/** Provider actually serving the dark street style (for attribution/comments). */
export const DARK_BASEMAP_PROVIDER = MAPTILER_API_KEY ? 'MapTiler' : 'CARTO';

export const DARK_BASEMAP_STYLE_URL = MAPTILER_API_KEY
  ? `https://api.maptiler.com/maps/streets-v4-dark/style.json?key=${encodeURIComponent(MAPTILER_API_KEY)}`
  : CARTO_DARK_FALLBACK_STYLE_URL;
export const BASEMAPS = {
  osm: {
    id: 'osm',
    label: 'Street',
    layerId: 'basemap-osm',
    source: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors',
    },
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
    styleUrl: DARK_BASEMAP_STYLE_URL,
    // Raster tile template used only for the basemap-selector thumbnail.
    // (Without a MapTiler key the CARTO fallback has no usable raster tile,
    // so the selector falls back to an icon.)
    previewTiles: MAPTILER_API_KEY
      ? [
          `https://api.maptiler.com/maps/streets-v4-dark/{z}/{x}/{y}.png?key=${encodeURIComponent(MAPTILER_API_KEY)}`,
        ]
      : undefined,
    // Rendered by MapLibre from the style's own TileJSON attribution
    // ("© MapTiler © OpenStreetMap contributors" or, for the CARTO fallback,
    // "© OpenStreetMap contributors © CARTO").
    attribution: MAPTILER_API_KEY
      ? '© MapTiler © OpenStreetMap contributors'
      : '© OpenStreetMap contributors © CARTO',
  },
};

// Only the manually selectable basemaps. 'dark' follows the app theme instead.
export const BASEMAP_OPTIONS = [BASEMAPS.osm, BASEMAPS.satellite];

/**
 * Maps the user's basemap selection to the basemap actually shown: the Street
 * selection renders with the dark style while the app theme is dark, and with
 * the standard OpenStreetMap layer while it is light. Satellite is unaffected.
 */
export function resolveEffectiveBasemapId(selectedBasemapId, themeMode) {
  const selected = BASEMAPS[selectedBasemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];

  if (selected.id === DEFAULT_BASEMAP_ID && themeMode === 'dark') {
    return 'dark';
  }

  return selected.id;
}

// Fixed tile (San Francisco, zoom 12) used for the map-type preview thumbnails.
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

export const EDITABLE_MARKER_STYLE = {
  startColor: colors.primary,
  endColor: colors.error,
  pendingColor: colors.textMuted,
  waypointColor: colors.primaryHighlight,
  strokeColor: colors.surface,
  size: 20,
  strokeWidth: 3,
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

export function buildMapStyle(basemapId = DEFAULT_BASEMAP_ID) {
  // Raster basemaps only; the dark basemap is an external style (see below).
  const requested = BASEMAPS[basemapId];
  const basemap =
    requested?.source ? requested : BASEMAPS[DEFAULT_BASEMAP_ID];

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
          'line-color': colors.primary,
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
 * that carry one (dark), otherwise the internally built raster style.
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
  const style = buildMapStyle(DEFAULT_BASEMAP_ID);
  const sources = { ...style.sources };

  delete sources[DEFAULT_BASEMAP_ID];

  return { sources, layers: style.layers.slice(1) };
}
