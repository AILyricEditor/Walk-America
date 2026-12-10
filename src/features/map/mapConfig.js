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
 * Basemap catalogue. Every entry is renderer-agnostic MapLibre source data:
 * - osm: OpenStreetMap raster tiles (default).
 * - satellite: Esri World Imagery raster tiles.
 */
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
};

export const BASEMAP_OPTIONS = Object.values(BASEMAPS);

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

/** Straight dashed connector between the selected start and end points. */
export function startEndConnector(start, end) {
  if (!start || !end) {
    return emptyWalkingRoute();
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: [
        [start.longitude, start.latitude],
        [end.longitude, end.latitude],
      ],
    },
  };
}

export function buildMapStyle(basemapId = DEFAULT_BASEMAP_ID) {
  const basemap = BASEMAPS[basemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];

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
          'line-color': colors.secondary,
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
          'circle-color': colors.secondary,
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
