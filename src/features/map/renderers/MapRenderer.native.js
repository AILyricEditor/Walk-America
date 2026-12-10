import { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import {
  BASEMAPS,
  BASEMAP_ANCHOR_LAYER_ID,
  BASEMAP_OPTIONS,
  DEFAULT_BASEMAP_ID,
  DEFAULT_MAP_BOUNDS,
  EDITABLE_MARKER_STYLE,
  MAPLIBRE_GL_VERSION,
  START_END_CONNECTOR_SOURCE_ID,
  USER_LOCATION_SOURCE_ID,
  WALKING_ENDPOINTS_SOURCE_ID,
  WALKING_ROUTE_SOURCE_ID,
  buildMapStyle,
  emptyWalkingRoute,
  userLocationFeature,
  walkingRouteEndpoints,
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
  const bounds = JSON.stringify(DEFAULT_MAP_BOUNDS);
  const basemaps = JSON.stringify(BASEMAPS);
  const basemapOptions = JSON.stringify(BASEMAP_OPTIONS);
  const defaultBasemap = JSON.stringify(DEFAULT_BASEMAP_ID);
  const basemapAnchorLayer = JSON.stringify(BASEMAP_ANCHOR_LAYER_ID);
  const userLocationSource = JSON.stringify(USER_LOCATION_SOURCE_ID);
  const walkingRouteSource = JSON.stringify(WALKING_ROUTE_SOURCE_ID);
  const walkingEndpointsSource = JSON.stringify(WALKING_ENDPOINTS_SOURCE_ID);
  const markerStyle = JSON.stringify(EDITABLE_MARKER_STYLE);
  const connectorSource = JSON.stringify(START_END_CONNECTOR_SOURCE_ID);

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
      const BASEMAP_ANCHOR_LAYER_ID = ${basemapAnchorLayer};
      const DEFAULT_MAP_BOUNDS = ${bounds};
      const USER_LOCATION_SOURCE_ID = ${userLocationSource};
      const WALKING_ROUTE_SOURCE_ID = ${walkingRouteSource};
      const WALKING_ENDPOINTS_SOURCE_ID = ${walkingEndpointsSource};
      const EDITABLE_MARKER_STYLE = ${markerStyle};
      const START_END_CONNECTOR_SOURCE_ID = ${connectorSource};

      let requestedBasemap = DEFAULT_BASEMAP_ID;

      const map = new maplibregl.Map({
        container: 'map',
        style: ${style},
        bounds: DEFAULT_MAP_BOUNDS,
        fitBoundsOptions: { padding: 24 },
      });

      function applyBasemap(basemapId) {
        const active = BASEMAPS[basemapId] || BASEMAPS[DEFAULT_BASEMAP_ID];

        if (!map.getLayer(BASEMAP_ANCHOR_LAYER_ID)) {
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
            BASEMAP_ANCHOR_LAYER_ID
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
        map.fitBounds(DEFAULT_MAP_BOUNDS, { padding: 24, duration: 600 });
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

      window.setWalkingRoute = function (geometry, endpoints, bounds) {
        const source = map.getSource(WALKING_ROUTE_SOURCE_ID);
        const endpointSource = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);
        if (source) {
          source.setData(geometry);
        }
        if (endpointSource) {
          endpointSource.setData(endpoints);
        }
        if (bounds) {
          map.fitBounds(bounds, { padding: 32, duration: 600 });
        }
      };

      const markerInstances = { start: null, end: null };
      const markerDragging = { start: false, end: false };
      let editableMarkers = [];
      let markersDraggable = false;

      function connectorData(start, end) {
        if (!start || !end) {
          return { type: 'FeatureCollection', features: [] };
        }
        return {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [start.lng, start.lat],
              [end.lng, end.lat],
            ],
          },
        };
      }

      function syncConnectorFromMarkers() {
        const source = map.getSource(START_END_CONNECTOR_SOURCE_ID);
        if (!source) {
          return;
        }
        source.setData(
          connectorData(
            markerInstances.start?.getLngLat(),
            markerInstances.end?.getLngLat()
          )
        );
      }

      function createMarkerElement(kind) {
        const style = EDITABLE_MARKER_STYLE;
        const element = document.createElement('div');
        element.style.boxSizing = 'border-box';
        element.style.width = style.size + 'px';
        element.style.height = style.size + 'px';
        element.style.borderRadius = '50%';
        element.style.backgroundColor = kind === 'start' ? style.startColor : style.endColor;
        element.style.border = style.strokeWidth + 'px solid ' + style.strokeColor;
        element.style.boxShadow = '0 1px 4px rgba(0, 0, 0, 0.35)';
        element.style.cursor = 'grab';
        element.style.touchAction = 'none';
        element.setAttribute('role', 'button');
        element.setAttribute('tabindex', '0');
        element.setAttribute('aria-label', kind === 'start' ? 'Starting point marker' : 'Destination marker');
        return element;
      }

      function setMarkerHandlers(mapInstance, marker, kind) {
        marker.on('drag', syncConnectorFromMarkers);

        marker.on('dragstart', () => {
          markerDragging[kind] = true;
          mapInstance.dragPan.disable();
          mapInstance.dragRotate.disable();
          mapInstance.touchZoomRotate.disable();
          mapInstance.doubleClickZoom.disable();
          mapInstance.getCanvas().style.cursor = 'grabbing';
          const source = mapInstance.getSource(WALKING_ROUTE_SOURCE_ID);
          if (source) {
            source.setData({ type: 'FeatureCollection', features: [] });
          }
        });

        marker.on('dragend', () => {
          markerDragging[kind] = false;
          mapInstance.dragPan.enable();
          mapInstance.dragRotate.enable();
          mapInstance.touchZoomRotate.enable();
          mapInstance.doubleClickZoom.enable();
          mapInstance.getCanvas().style.cursor = '';
          syncConnectorFromMarkers();
          const position = marker.getLngLat();
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'marker-drag-end',
              kind,
              latitude: position.lat,
              longitude: position.lng,
            }));
          }
        });
      }

      window.setEditableMarkers = function (markers, draggable) {
        editableMarkers = Array.isArray(markers) ? markers : [];
        markersDraggable = Boolean(draggable);

        ['start', 'end'].forEach((kind) => {
          const data = editableMarkers.find((marker) => marker.kind === kind);
          let instance = markerInstances[kind];

          if (!data) {
            if (instance) {
              instance.remove();
              markerInstances[kind] = null;
            }
            return;
          }

          if (!instance) {
            instance = new maplibregl.Marker({
              element: createMarkerElement(kind),
              anchor: 'center',
              draggable: markersDraggable,
            })
              .setLngLat([data.longitude, data.latitude])
              .addTo(map);
            setMarkerHandlers(map, instance, kind);
            markerInstances[kind] = instance;
          } else {
            instance.setDraggable(markersDraggable);
            if (!markerDragging[kind]) {
              instance.setLngLat([data.longitude, data.latitude]);
            }
          }
        });

        syncConnectorFromMarkers();
      };

      map.on('load', () => applyBasemap(requestedBasemap));
      new ResizeObserver(() => map.resize()).observe(document.getElementById('map'));
    </script>
  </body>
</html>`;
}

export function MapRenderer({
  basemap = DEFAULT_BASEMAP_ID,
  userLocation = null,
  route = null,
  markers = null,
  onMarkerDragEnd = null,
  ref,
}) {
  const webViewRef = useRef(null);
  const basemapRef = useRef(basemap);
  const userLocationRef = useRef(userLocation);
  const routeRef = useRef(route);
  const markersRef = useRef(markers);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  const html = useMemo(buildMapHtml, []);

  basemapRef.current = basemap;
  userLocationRef.current = userLocation;
  routeRef.current = route;
  markersRef.current = markers;
  onMarkerDragEndRef.current = onMarkerDragEnd;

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

  const syncWalkingRoute = () => {
    const currentRoute = routeRef.current;
    const editable = Array.isArray(markersRef.current);
    const stops = editable ? markersRef.current : currentRoute?.stops;
    const endpoints = stops?.length
      ? walkingRouteEndpoints(stops, {
          includeStart: !editable,
          includeEnd: !editable,
        })
      : emptyWalkingRoute();

    run(`
      window.setWalkingRoute && window.setWalkingRoute(
        ${JSON.stringify(currentRoute?.geometry ?? emptyWalkingRoute())},
        ${JSON.stringify(endpoints)},
        ${JSON.stringify(currentRoute?.bounds ?? null)}
      );
    `);
  };

  const syncEditableMarkers = () => {
    run(`
      window.setEditableMarkers && window.setEditableMarkers(
        ${JSON.stringify(Array.isArray(markersRef.current) ? markersRef.current : [])},
        ${Boolean(onMarkerDragEndRef.current)}
      );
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

  useEffect(() => {
    syncWalkingRoute();
  }, [route, markers]);

  useEffect(() => {
    syncEditableMarkers();
  }, [markers, onMarkerDragEnd]);

  return (
    <WebView
      ref={webViewRef}
      source={{ html }}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      androidLayerType="hardware"
      setSupportMultipleWindows={false}
      onMessage={(event) => {
        try {
          const message = JSON.parse(event.nativeEvent.data);
          if (message?.type === 'marker-drag-end') {
            onMarkerDragEndRef.current?.({
              kind: message.kind,
              latitude: message.latitude,
              longitude: message.longitude,
            });
          }
        } catch (error) {
          // Ignore non-JSON messages from the map page.
        }
      }}
      onLoadEnd={() => {
        syncBasemap();
        syncUserLocation();
        syncWalkingRoute();
        syncEditableMarkers();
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
