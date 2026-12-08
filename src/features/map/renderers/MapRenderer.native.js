import { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import {
  BASEMAPS,
  BASEMAP_OPTIONS,
  DEFAULT_BASEMAP_ID,
  JOURNEY_BOUNDS,
  JOURNEY_FIRST_LAYER_ID,
  MAPLIBRE_GL_VERSION,
  USER_LOCATION_SOURCE_ID,
  buildMapStyle,
  userLocationFeature,
} from '../mapConfig';

/**
 * Android renderer: the same MapLibre GL JS map inside a WebView.
 *
 * MapLibre GL JS is loaded as an ES module from unpkg (free, no key) because
 * the map needs network access for tiles anyway. Touch gestures are handled by
 * GL JS; the viewport meta keeps the WebView from page-zooming over the map.
 */
function buildMapHtml() {
  const style = JSON.stringify(buildMapStyle());
  const bounds = JSON.stringify(JOURNEY_BOUNDS);
  const basemaps = JSON.stringify(BASEMAPS);
  const basemapOptions = JSON.stringify(BASEMAP_OPTIONS);
  const defaultBasemap = JSON.stringify(DEFAULT_BASEMAP_ID);
  const journeyFirstLayer = JSON.stringify(JOURNEY_FIRST_LAYER_ID);
  const userLocationSource = JSON.stringify(USER_LOCATION_SOURCE_ID);

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
    />
    <link
      href="https://unpkg.com/maplibre-gl@${MAPLIBRE_GL_VERSION}/dist/maplibre-gl.css"
      rel="stylesheet"
    />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        height: 100%;
        background: #F7F5EF;
        overscroll-behavior: none;
      }
      #map { width: 100%; height: 100%; touch-action: none; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script type="module">
      import * as maplibregl from 'https://unpkg.com/maplibre-gl@${MAPLIBRE_GL_VERSION}/dist/maplibre-gl.mjs';

      const BASEMAPS = ${basemaps};
      const BASEMAP_OPTIONS = ${basemapOptions};
      const DEFAULT_BASEMAP_ID = ${defaultBasemap};
      const JOURNEY_FIRST_LAYER_ID = ${journeyFirstLayer};
      const JOURNEY_BOUNDS = ${bounds};
      const USER_LOCATION_SOURCE_ID = ${userLocationSource};

      let requestedBasemap = DEFAULT_BASEMAP_ID;

      const map = new maplibregl.Map({
        container: 'map',
        style: ${style},
        bounds: JOURNEY_BOUNDS,
        fitBoundsOptions: { padding: 24 },
      });

      function applyBasemap(basemapId) {
        const active = BASEMAPS[basemapId] || BASEMAPS[DEFAULT_BASEMAP_ID];

        if (!map.getLayer(JOURNEY_FIRST_LAYER_ID)) {
          return false;
        }

        BASEMAP_OPTIONS.forEach((basemap) => {
          if (basemap.id === active.id) {
            return;
          }
          if (map.getLayer(basemap.layerId)) {
            map.removeLayer(basemap.layerId);
          }
          if (map.getSource(basemap.id)) {
            map.removeSource(basemap.id);
          }
        });

        if (!map.getSource(active.id)) {
          map.addSource(active.id, active.source);
          map.addLayer(
            { id: active.layerId, type: 'raster', source: active.id },
            JOURNEY_FIRST_LAYER_ID
          );
        }

        return true;
      }

      window.setBasemap = function (basemapId) {
        requestedBasemap = basemapId;
        applyBasemap(requestedBasemap);
      };

      window.mapZoomIn = function () {
        map.zoomIn();
      };

      window.mapZoomOut = function () {
        map.zoomOut();
      };

      window.mapRecenter = function () {
        map.fitBounds(JOURNEY_BOUNDS, { padding: 24, duration: 600 });
      };

      window.setUserLocation = function (collection) {
        const source = map.getSource(USER_LOCATION_SOURCE_ID);
        if (source) {
          source.setData(collection);
        }
      };

      window.goToLocation = function (lngLat) {
        map.flyTo({ center: lngLat, zoom: Math.max(map.getZoom(), 10) });
      };

      map.on('load', () => applyBasemap(requestedBasemap));
      new ResizeObserver(() => map.resize()).observe(document.getElementById('map'));
    </script>
  </body>
</html>`;
}

export function MapRenderer({ basemap = DEFAULT_BASEMAP_ID, userLocation = null, ref }) {
  const webViewRef = useRef(null);
  const basemapRef = useRef(basemap);
  const userLocationRef = useRef(userLocation);
  const html = useMemo(buildMapHtml, []);

  basemapRef.current = basemap;
  userLocationRef.current = userLocation;

  const run = (script) => {
    webViewRef.current?.injectJavaScript(`${script} true;`);
  };

  const syncBasemap = () => {
    run(`window.setBasemap && window.setBasemap(${JSON.stringify(basemapRef.current)});`);
  };

  const syncUserLocation = () => {
    const location = userLocationRef.current;
    if (!location) {
      return;
    }

    run(`
      window.setUserLocation && window.setUserLocation(${JSON.stringify(
        userLocationFeature(location),
      )});
      window.goToLocation && window.goToLocation([${location.longitude}, ${location.latitude}]);
    `);
  };

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => run('window.mapZoomIn && window.mapZoomIn();'),
      zoomOut: () => run('window.mapZoomOut && window.mapZoomOut();'),
      recenter: () => run('window.mapRecenter && window.mapRecenter();'),
    }),
    [],
  );

  useEffect(() => {
    syncBasemap();
  }, [basemap]);

  useEffect(() => {
    syncUserLocation();
  }, [userLocation]);

  return (
    <WebView
      ref={webViewRef}
      source={{ html }}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      androidLayerType="hardware"
      setSupportMultipleWindows={false}
      onLoadEnd={() => {
        syncBasemap();
        syncUserLocation();
      }}
      style={styles.webview}
    />
  );
}

const styles = StyleSheet.create({
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
