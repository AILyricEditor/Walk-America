import { colors } from '../../theme/colors';

/**
 * Shared map data and basemap configuration, independent of the renderer.
 *
 * These values are consumed by the MapLibre GL JS web renderer and by the
 * WebView renderer used on Android. A future native MapLibre RN renderer can
 * reuse them unchanged.
 */

export const SAN_FRANCISCO = [-122.4194, 37.7749];
export const NEW_YORK_CITY = [-74.006, 40.7128];

// Covers the continental US with a little breathing room around the coasts.
export const JOURNEY_BOUNDS = [-125.5, 31.5, -66.5, 49.5];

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

// Basemap layers are inserted below this layer so the route stays on top.
export const JOURNEY_FIRST_LAYER_ID = 'journey-route-line';

export const USER_LOCATION_SOURCE_ID = 'user-location';
export const USER_LOCATION_ACCURACY_LAYER_ID = 'user-location-accuracy';
export const USER_LOCATION_LAYER_ID = 'user-location-dot';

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

const JOURNEY_ROUTE = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'LineString',
    coordinates: [SAN_FRANCISCO, NEW_YORK_CITY],
  },
};

const JOURNEY_ENDPOINTS = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { stop: 'start' },
      geometry: { type: 'Point', coordinates: SAN_FRANCISCO },
    },
    {
      type: 'Feature',
      properties: { stop: 'end' },
      geometry: { type: 'Point', coordinates: NEW_YORK_CITY },
    },
  ],
};

export function buildMapStyle(basemapId = DEFAULT_BASEMAP_ID) {
  const basemap = BASEMAPS[basemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];

  return {
    version: 8,
    name: `Walk Across America - ${basemap.label}`,
    sources: {
      [basemap.id]: basemap.source,
      'journey-route': {
        type: 'geojson',
        data: JOURNEY_ROUTE,
      },
      'journey-endpoints': {
        type: 'geojson',
        data: JOURNEY_ENDPOINTS,
      },
      [USER_LOCATION_SOURCE_ID]: {
        type: 'geojson',
        data: userLocationFeature(),
      },
    },
    layers: [
      {
        id: basemap.layerId,
        type: 'raster',
        source: basemap.id,
      },
      {
        id: JOURNEY_FIRST_LAYER_ID,
        type: 'line',
        source: 'journey-route',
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
        id: 'journey-endpoints',
        type: 'circle',
        source: 'journey-endpoints',
        paint: {
          'circle-radius': 7,
          'circle-color': colors.secondary,
          'circle-stroke-color': colors.surface,
          'circle-stroke-width': 2,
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
