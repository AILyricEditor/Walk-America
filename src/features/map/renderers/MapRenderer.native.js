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
  WALKING_WAYPOINT_LAYER_ID,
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
function buildMapHtml(initialBasemapId = DEFAULT_BASEMAP_ID, initialRotationEnabled = false) {
  const requested = BASEMAPS[initialBasemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];
  const initialBasemap = requested.id;
  // The dark basemap is an external vector style URL; raster basemaps use the
  // internally built styles (embedded for setStyle after a dark detour).
  const initialStyle = requested.styleUrl
    ? requested.styleUrl
    : buildMapStyle(initialBasemap);
  const basemapStyles = {
    [BASEMAPS.osm.id]: buildMapStyle(BASEMAPS.osm.id),
    [BASEMAPS.satellite.id]: buildMapStyle(BASEMAPS.satellite.id),
  };
  const pageBackground = requested.styleUrl ? '#0C0C0C' : '#F7F5EF';
  const style = JSON.stringify(initialStyle);
  const styles = JSON.stringify(basemapStyles);
  const initialBasemapJson = JSON.stringify(initialBasemap);
  const rotationEnabledJson = JSON.stringify(Boolean(initialRotationEnabled));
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
  const waypointLayer = JSON.stringify(WALKING_WAYPOINT_LAYER_ID);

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
        background: ${pageBackground};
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
      const WALKING_WAYPOINT_LAYER_ID = ${waypointLayer};
      const BASEMAP_STYLES = ${styles};

      let requestedBasemap = ${initialBasemapJson};
      let appliedBasemap = requestedBasemap;
      let rotationEnabled = ${rotationEnabledJson};
      // Latest overlay data, restored after a style switch (dark <-> raster)
      // replaces the whole style document.
      let lastUserLocationCollection = null;
      let lastRouteData = null;

      const map = new maplibregl.Map({
        container: 'map',
        style: ${style},
        bounds: DEFAULT_MAP_BOUNDS,
        fitBoundsOptions: { padding: 24 },
        dragRotate: ${rotationEnabledJson},
      });

      if (!rotationEnabled) {
        map.touchZoomRotate.disableRotation();
        if (map.keyboard) {
          map.keyboard.disableRotation();
        }
      }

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

      function installOverlays() {
        const template = BASEMAP_STYLES[DEFAULT_BASEMAP_ID];
        const style = map.getStyle();
        if (!style) {
          return;
        }
        const firstSymbol = style.layers.find((layer) => layer.type === 'symbol');
        const beforeId = firstSymbol ? firstSymbol.id : undefined;

        Object.keys(template.sources).forEach((id) => {
          if (id === DEFAULT_BASEMAP_ID) {
            return;
          }
          if (!map.getSource(id)) {
            map.addSource(id, template.sources[id]);
          }
        });

        template.layers.slice(1).forEach((layer) => {
          if (!map.getLayer(layer.id)) {
            map.addLayer(layer, beforeId);
          }
        });
      }

      function restoreOverlayData() {
        installOverlays();

        const applied = BASEMAPS[appliedBasemap];
        if (applied && applied.source && !map.getLayer(applied.layerId)) {
          applyBasemap(appliedBasemap);
        }

        if (lastUserLocationCollection) {
          const source = map.getSource(USER_LOCATION_SOURCE_ID);
          if (source) {
            source.setData(lastUserLocationCollection);
          }
        }

        if (lastRouteData) {
          const routeSource = map.getSource(WALKING_ROUTE_SOURCE_ID);
          if (routeSource) {
            routeSource.setData(lastRouteData.geometry);
          }
          const endpointsSource = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);
          if (endpointsSource) {
            endpointsSource.setData(lastRouteData.endpoints);
          }
        }

        syncConnectorFromMarkers();
      }

      map.on('style.load', restoreOverlayData);

      window.setBasemap = function (basemapId) {
        requestedBasemap = basemapId;

        if (basemapId === appliedBasemap) {
          return;
        }

        const target = BASEMAPS[basemapId] || BASEMAPS[DEFAULT_BASEMAP_ID];
        const current = BASEMAPS[appliedBasemap];
        const targetIsRaster = Boolean(target.source);
        const currentIsRaster = Boolean(current && current.source);
        appliedBasemap = target.id;

        // Raster-to-raster swaps keep the style, camera, and overlay data.
        if (targetIsRaster && currentIsRaster) {
          applyBasemap(target.id);
          return;
        }

        // Switching to or from the external dark style replaces the whole
        // style; the style.load handler re-installs overlays and restores
        // their data.
        map.setStyle(
          target.styleUrl ||
            BASEMAP_STYLES[target.id] ||
            BASEMAP_STYLES[DEFAULT_BASEMAP_ID]
        );
      };

      window.setRotationEnabled = function (enabled) {
        rotationEnabled = Boolean(enabled);
        if (rotationEnabled) {
          map.dragRotate.enable();
          map.touchZoomRotate.enableRotation();
          if (map.keyboard) {
            map.keyboard.enableRotation();
          }
        } else {
          map.dragRotate.disable();
          map.touchZoomRotate.disableRotation();
          if (map.keyboard) {
            map.keyboard.disableRotation();
          }
        }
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
        lastUserLocationCollection = collection;
        const source = map.getSource(USER_LOCATION_SOURCE_ID);
        if (source) {
          source.setData(collection);
        }
      };

      window.goToLocation = function (lngLat) {
        map.flyTo({ center: lngLat, zoom: Math.max(map.getZoom(), 10) });
      };

      window.setRouteRequested = function (requested) {
        routeRequested = Boolean(requested);
        refreshMarkerColors();
      };

      window.setWalkingRoute = function (geometry, endpoints, bounds) {
        lastRouteData = { geometry, endpoints };
        const source = map.getSource(WALKING_ROUTE_SOURCE_ID);
        const endpointSource = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);
        if (source) {
          source.setData(geometry);
        }
        if (endpointSource) {
          endpointSource.setData(endpoints);
        }
        hasWalkingRoute = Boolean(
          geometry && geometry.features && geometry.features.length
        );
        refreshMarkerColors();
        syncConnectorFromMarkers();
        if (bounds) {
          map.fitBounds(bounds, { padding: 32, duration: 600 });
        }
      };

      const markerInstances = {};
      const markerDragging = {};
      let editableMarkers = [];
      let markersDraggable = false;
      let suppressNextTap = false;
      let hasWalkingRoute = false;
      let routeRequested = false;

      function syncConnectorFromMarkers() {
        const source = map.getSource(START_END_CONNECTOR_SOURCE_ID);
        if (!source) {
          return;
        }

        if (hasWalkingRoute) {
          source.setData({ type: 'FeatureCollection', features: [] });
          return;
        }

        const coordinates = editableMarkers
          .map((marker) => markerInstances[marker.id]?.getLngLat())
          .filter(Boolean)
          .map((position) => [position.lng, position.lat]);

        if (coordinates.length < 2) {
          source.setData({ type: 'FeatureCollection', features: [] });
          return;
        }

        source.setData({
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates,
          },
        });
      }

      function markerColor(kind) {
        const style = EDITABLE_MARKER_STYLE;
        if (kind === 'start') {
          return style.startColor;
        }
        if (kind === 'end') {
          return hasWalkingRoute || routeRequested
            ? style.endColor
            : style.pendingColor;
        }
        return style.waypointColor;
      }

      function refreshMarkerColors() {
        editableMarkers.forEach((marker) => {
          const instance = markerInstances[marker.id];
          if (instance) {
            instance.getElement().style.backgroundColor = markerColor(marker.kind);
          }
        });
      }

      function createMarkerElement(kind) {
        const style = EDITABLE_MARKER_STYLE;
        const color = markerColor(kind);
        const label =
          kind === 'start'
            ? 'Starting point marker'
            : kind === 'end'
              ? 'Destination marker'
              : 'Stop marker';
        const element = document.createElement('div');
        element.style.boxSizing = 'border-box';
        element.style.width = style.size + 'px';
        element.style.height = style.size + 'px';
        element.style.borderRadius = '50%';
        element.style.backgroundColor = color;
        element.style.border = style.strokeWidth + 'px solid ' + style.strokeColor;
        element.style.boxShadow = '0 1px 4px rgba(0, 0, 0, 0.35)';
        element.style.cursor = 'grab';
        element.style.touchAction = 'none';
        element.setAttribute('role', 'button');
        element.setAttribute('tabindex', '0');
        element.setAttribute('aria-label', label);
        return element;
      }

      function setMarkerHandlers(mapInstance, marker, data) {
        const markerId = data.id;
        marker.on('drag', syncConnectorFromMarkers);

        marker.on('dragstart', () => {
          markerDragging[markerId] = true;
          mapInstance.dragPan.disable();
          mapInstance.dragRotate.disable();
          mapInstance.touchZoomRotate.disable();
          mapInstance.doubleClickZoom.disable();
          mapInstance.getCanvas().style.cursor = 'grabbing';
          lastRouteData = {
            geometry: { type: 'FeatureCollection', features: [] },
            endpoints: { type: 'FeatureCollection', features: [] },
          };
          const source = mapInstance.getSource(WALKING_ROUTE_SOURCE_ID);
          if (source) {
            source.setData({ type: 'FeatureCollection', features: [] });
          }
        });

        marker.on('dragend', () => {
          markerDragging[markerId] = false;
          mapInstance.dragPan.enable();
          if (rotationEnabled) {
            mapInstance.dragRotate.enable();
          }
          mapInstance.touchZoomRotate.enable();
          if (!rotationEnabled) {
            mapInstance.touchZoomRotate.disableRotation();
          }
          mapInstance.doubleClickZoom.enable();
          mapInstance.getCanvas().style.cursor = '';
          suppressNextTap = true;
          syncConnectorFromMarkers();
          const position = marker.getLngLat();
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'marker-drag-end',
              kind: data.kind,
              id: markerId,
              latitude: position.lat,
              longitude: position.lng,
            }));
          }
        });
      }

      window.setEditableMarkers = function (markers, draggable) {
        editableMarkers = Array.isArray(markers) ? markers : [];
        markersDraggable = Boolean(draggable);

        const currentIds = editableMarkers.map((marker) => marker.id);

        Object.keys(markerInstances).forEach((id) => {
          if (currentIds.indexOf(id) === -1) {
            markerInstances[id].remove();
            delete markerInstances[id];
          }
        });

        editableMarkers.forEach((data) => {
          let instance = markerInstances[data.id];

          if (!instance) {
            instance = new maplibregl.Marker({
              element: createMarkerElement(data.kind),
              anchor: 'center',
              draggable: markersDraggable,
            })
              .setLngLat([data.longitude, data.latitude])
              .addTo(map);
            setMarkerHandlers(map, instance, data);
            markerInstances[data.id] = instance;
          } else {
            instance.setDraggable(markersDraggable);
            instance.getElement().style.backgroundColor = markerColor(data.kind);
            if (!markerDragging[data.id]) {
              instance.setLngLat([data.longitude, data.latitude]);
            }
          }
        });

        syncConnectorFromMarkers();
      };

      map.on('load', () => window.setBasemap(requestedBasemap));
      new ResizeObserver(() => map.resize()).observe(document.getElementById('map'));

      let pointerActive = false;
      let pointerStart = null;
      let pointerMoved = false;
      const TAP_MOVE_THRESHOLD = 10;

      function notifyMapInteraction() {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'map-interaction' })
          );
        }
      }

      map.on('mousedown', (event) => {
        pointerActive = true;
        pointerStart = event.point;
        pointerMoved = false;
        notifyMapInteraction();
      });
      map.on('mousemove', (event) => {
        if (
          pointerActive &&
          pointerStart &&
          event.point &&
          Math.hypot(event.point.x - pointerStart.x, event.point.y - pointerStart.y) > TAP_MOVE_THRESHOLD
        ) {
          pointerMoved = true;
        }
      });
      map.on('mouseup', () => {
        pointerActive = false;
      });
      map.on('touchstart', (event) => {
        pointerActive = true;
        pointerStart = event.points[0];
        pointerMoved = false;
        notifyMapInteraction();
      });
      map.on('touchmove', (event) => {
        if (
          pointerActive &&
          pointerStart &&
          event.points[0] &&
          Math.hypot(event.points[0].x - pointerStart.x, event.points[0].y - pointerStart.y) > TAP_MOVE_THRESHOLD
        ) {
          pointerMoved = true;
        }
      });
      map.on('touchend', () => {
        pointerActive = false;
      });

      map.on('click', (event) => {
        const wasDrag = pointerMoved || suppressNextTap;
        pointerMoved = false;
        suppressNextTap = false;

        if (wasDrag) {
          return;
        }

        const target = event.originalEvent && event.originalEvent.target;
        if (target && target.closest && target.closest('[aria-label$="marker"]')) {
          return;
        }

        if (
          map.getLayer(WALKING_WAYPOINT_LAYER_ID) &&
          map.queryRenderedFeatures(event.point, { layers: [WALKING_WAYPOINT_LAYER_ID] }).length > 0
        ) {
          return;
        }

        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'map-tap',
            latitude: event.lngLat.lat,
            longitude: event.lngLat.lng,
          }));
        }
      });
    </script>
  </body>
</html>`;
}

export function MapRenderer({
  basemap = DEFAULT_BASEMAP_ID,
  rotationEnabled = false,
  userLocation = null,
  route = null,
  routeRequested = false,
  markers = null,
  onMarkerDragEnd = null,
  onMapTap = null,
  onMapInteraction = null,
  ref,
}) {
  const webViewRef = useRef(null);
  const basemapRef = useRef(basemap);
  const rotationEnabledRef = useRef(rotationEnabled);
  const userLocationRef = useRef(userLocation);
  const routeRef = useRef(route);
  const routeRequestedRef = useRef(routeRequested);
  const markersRef = useRef(markers);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  const onMapTapRef = useRef(onMapTap);
  const onMapInteractionRef = useRef(onMapInteraction);
  const html = useMemo(() => buildMapHtml(basemap, rotationEnabled), []);

  basemapRef.current = basemap;
  rotationEnabledRef.current = rotationEnabled;
  userLocationRef.current = userLocation;
  routeRef.current = route;
  routeRequestedRef.current = routeRequested;
  markersRef.current = markers;
  onMarkerDragEndRef.current = onMarkerDragEnd;
  onMapTapRef.current = onMapTap;
  onMapInteractionRef.current = onMapInteraction;

  const run = (script) => {
    webViewRef.current?.injectJavaScript(`${script} true;`);
  };

  const syncBasemap = () => {
    run(`window.setBasemap && window.setBasemap(${JSON.stringify(basemapRef.current)});`);
  };

  const syncRotation = () => {
    run(
      `window.setRotationEnabled && window.setRotationEnabled(${Boolean(
        rotationEnabledRef.current,
      )});`,
    );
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
    // Editable stops are draggable DOM markers, so the endpoint layer is empty.
    const stops = editable ? [] : currentRoute?.stops;
    const endpoints = stops?.length
      ? walkingRouteEndpoints(stops)
      : emptyWalkingRoute();

    run(`
      window.setWalkingRoute && window.setWalkingRoute(
        ${JSON.stringify(currentRoute?.geometry ?? emptyWalkingRoute())},
        ${JSON.stringify(endpoints)},
        ${JSON.stringify(currentRoute?.bounds ?? null)}
      );
    `);
  };

  const syncRouteRequested = () => {
    run(
      `window.setRouteRequested && window.setRouteRequested(${Boolean(
        routeRequestedRef.current,
      )});`,
    );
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
    syncRotation();
  }, [rotationEnabled]);

  useEffect(() => {
    syncUserLocation();
  }, [userLocation]);

  useEffect(() => {
    syncWalkingRoute();
  }, [route, markers]);

  useEffect(() => {
    syncRouteRequested();
  }, [routeRequested]);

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
              id: message.id,
              latitude: message.latitude,
              longitude: message.longitude,
            });
          } else if (message?.type === 'map-tap') {
            onMapTapRef.current?.({
              latitude: message.latitude,
              longitude: message.longitude,
            });
          } else if (message?.type === 'map-interaction') {
            onMapInteractionRef.current?.();
          }
        } catch (error) {
          // Ignore non-JSON messages from the map page.
        }
      }}
      onLoadEnd={() => {
        syncBasemap();
        syncRotation();
        syncUserLocation();
        syncWalkingRoute();
        syncRouteRequested();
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
