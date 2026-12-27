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
  JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
  JOURNEY_PROGRESS_POSITION_SOURCE_ID,
  JOURNEY_PROGRESS_SOURCE_ID,
  JOURNEY_PROGRESS_TODAY_SOURCE_ID,
  buildMapStyle,
  buildOverlayStyle,
  emptyWalkingRoute,
  journeyProgressData,
  progressFocusBounds,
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
function buildMapHtml(
  initialBasemapId = DEFAULT_BASEMAP_ID,
  initialRotationEnabled = false,
  showAttribution = true,
  fitPadding = 32,
) {
  const requested = BASEMAPS[initialBasemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];
  const initialBasemap = requested.id;
  // The street basemap is an external vector style URL; raster basemaps use
  // the internally built styles (embedded for setStyle after a style switch).
  const initialStyle = requested.styleUrl
    ? requested.styleUrl
    : buildMapStyle(initialBasemap);
  const basemapStyles = {};
  BASEMAP_OPTIONS.forEach((basemap) => {
    if (basemap.source) {
      basemapStyles[basemap.id] = buildMapStyle(basemap.id);
    }
  });
  const overlayStyle = JSON.stringify(buildOverlayStyle());
  const pageBackground = requested.styleUrl ? '#0C0C0C' : '#F7F5EF';
  const style = JSON.stringify(initialStyle);
  const styles = JSON.stringify(basemapStyles);
  const initialBasemapJson = JSON.stringify(initialBasemap);
  const rotationEnabledJson = JSON.stringify(Boolean(initialRotationEnabled));
  const attributionOption = showAttribution ? '' : 'attributionControl: false,';
  const bounds = JSON.stringify(DEFAULT_MAP_BOUNDS);
  const fitPaddingJson = JSON.stringify(fitPadding);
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
  const journeyProgressSource = JSON.stringify(JOURNEY_PROGRESS_SOURCE_ID);
  const journeyProgressTodaySource = JSON.stringify(
    JOURNEY_PROGRESS_TODAY_SOURCE_ID,
  );
  const journeyProgressPositionSource = JSON.stringify(
    JOURNEY_PROGRESS_POSITION_SOURCE_ID,
  );
  const journeyProgressPositionHaloLayer = JSON.stringify(
    JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
  );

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
      @keyframes marker-pulse {
        0% { box-shadow: 0 0 0 0 rgba(0, 114, 163, 0.45); }
        70% { box-shadow: 0 0 0 10px rgba(0, 114, 163, 0); }
        100% { box-shadow: 0 0 0 0 rgba(0, 114, 163, 0); }
      }
      .app-route-tooltip .maplibregl-popup-content {
        background: rgba(23, 24, 25, 0.96);
        color: #fff;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 8px;
        padding: 6px 9px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.38);
      }
      .app-route-tooltip .maplibregl-popup-tip {
        border-top-color: rgba(23, 24, 25, 0.96);
      }
      .app-route-tooltip-title {
        font-size: 12px;
        font-weight: 700;
        line-height: 1.35;
      }
      .app-route-tooltip-content {
        margin-top: 1px;
        font-size: 11px;
        line-height: 1.35;
        opacity: 0.78;
      }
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
      const FIT_PADDING = ${fitPaddingJson};
      const USER_LOCATION_SOURCE_ID = ${userLocationSource};
      const WALKING_ROUTE_SOURCE_ID = ${walkingRouteSource};
      const WALKING_ENDPOINTS_SOURCE_ID = ${walkingEndpointsSource};
      const EDITABLE_MARKER_STYLE = ${markerStyle};
      const START_END_CONNECTOR_SOURCE_ID = ${connectorSource};
      const WALKING_WAYPOINT_LAYER_ID = ${waypointLayer};
      const JOURNEY_PROGRESS_SOURCE_ID = ${journeyProgressSource};
      const JOURNEY_PROGRESS_TODAY_SOURCE_ID = ${journeyProgressTodaySource};
      const JOURNEY_PROGRESS_POSITION_SOURCE_ID = ${journeyProgressPositionSource};
      const JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID = ${journeyProgressPositionHaloLayer};
      const BASEMAP_STYLES = ${styles};
      const OVERLAY_STYLE = ${overlayStyle};

      let requestedBasemap = ${initialBasemapJson};
      let appliedBasemap = requestedBasemap;
      let rotationEnabled = ${rotationEnabledJson};
      // Latest overlay data, restored after a style switch (dark <-> raster)
      // replaces the whole style document.
      let lastUserLocationCollection = null;
      let lastRouteData = null;
      let lastProgressData = null;
      let displayedDistance = null;
      let targetDistance = null;
      let positionAnimation = null;

      const map = new maplibregl.Map({
        container: 'map',
        style: ${style},
        bounds: DEFAULT_MAP_BOUNDS,
        fitBoundsOptions: { padding: 24 },
        dragRotate: ${rotationEnabledJson},
        ${attributionOption}
      });

      if (!rotationEnabled) {
        map.touchZoomRotate.disableRotation();
        if (map.keyboard) {
          map.keyboard.disableRotation();
        }
      }

      // Keep the compact "i" attribution button collapsed on entry.
      function collapseAttribution() {
        const control = document.querySelector(
          '.maplibregl-ctrl-attrib.maplibregl-compact'
        );
        if (control) {
          control.classList.remove('maplibregl-compact-show');
          control.removeAttribute('open');
        }
      }
      collapseAttribution();
      map.on('load', collapseAttribution);

      function applyBasemap(basemapId) {
        const active = BASEMAPS[basemapId] || BASEMAPS[DEFAULT_BASEMAP_ID];

        if (!map.getLayer(BASEMAP_ANCHOR_LAYER_ID)) {
          return false;
        }

        if (!active.source) {
          return true;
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
        const style = map.getStyle();
        if (!style) {
          return;
        }
        const firstSymbol = style.layers.find((layer) => layer.type === 'symbol');
        const beforeId = firstSymbol ? firstSymbol.id : undefined;

        Object.keys(OVERLAY_STYLE.sources).forEach((id) => {
          if (!map.getSource(id)) {
            map.addSource(id, OVERLAY_STYLE.sources[id]);
          }
        });

        OVERLAY_STYLE.layers.forEach((layer) => {
          if (!map.getLayer(layer.id)) {
            const layerBeforeId = layer.type === 'line' ? beforeId : undefined;
            map.addLayer(layer, layerBeforeId);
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

        if (lastProgressData) {
          const progressSource = map.getSource(JOURNEY_PROGRESS_SOURCE_ID);
          if (progressSource) {
            progressSource.setData(lastProgressData.route);
          }
          const todaySource = map.getSource(JOURNEY_PROGRESS_TODAY_SOURCE_ID);
          if (todaySource) {
            todaySource.setData(lastProgressData.today);
          }
          if (positionAnimation) {
            cancelAnimationFrame(positionAnimation);
            positionAnimation = null;
          }
          displayedDistance = targetDistance;
          const positionSource = map.getSource(JOURNEY_PROGRESS_POSITION_SOURCE_ID);
          if (positionSource) {
            positionSource.setData(lastProgressData.position);
          }
          if (lastProgressData.active) {
            const routeSource = map.getSource(WALKING_ROUTE_SOURCE_ID);
            if (routeSource) {
              routeSource.setData({ type: 'FeatureCollection', features: [] });
            }
            const endpointsSource = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);
            if (endpointsSource) {
              endpointsSource.setData({ type: 'FeatureCollection', features: [] });
            }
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

        // Switching to or from an external vector style replaces the whole
        // style; the style.load handler re-installs overlays and restores
        // their data.
        const nextStyle = target.styleUrl || BASEMAP_STYLES[target.id];
        if (nextStyle) {
          map.setStyle(nextStyle);
        }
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

      window.mapRecenter = function (bounds) {
        map.fitBounds(bounds || DEFAULT_MAP_BOUNDS, {
          padding: bounds ? FIT_PADDING : 24,
          duration: 600,
        });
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
          map.fitBounds(bounds, { padding: FIT_PADDING, duration: 600 });
        }
      };

      function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      }

      function progressPositionCollection(coordinate) {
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

      let positionPulseFrame = null;

      function stopPositionPulse() {
        if (positionPulseFrame) {
          cancelAnimationFrame(positionPulseFrame);
          positionPulseFrame = null;
        }
      }

      function startPositionPulse() {
        if (positionPulseFrame) {
          return;
        }
        if (!map.getLayer(JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID)) {
          return;
        }

        const startedAt = performance.now();
        function frame(now) {
          if (!map.getLayer(JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID)) {
            positionPulseFrame = null;
            return;
          }

          const t = ((now - startedAt) % 1600) / 1600;
          const radius = 10 + t * 14;
          const pulse = Math.sin(Math.PI * t);
          const opacity = 0.28 * pulse;
          const strokeOpacity = 0.22 * pulse;

          map.setPaintProperty(
            JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
            'circle-radius',
            radius,
          );
          map.setPaintProperty(
            JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
            'circle-opacity',
            opacity,
          );
          map.setPaintProperty(
            JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
            'circle-stroke-opacity',
            strokeOpacity,
          );

          positionPulseFrame = requestAnimationFrame(frame);
        }

        positionPulseFrame = requestAnimationFrame(frame);
      }

      function setProgressPosition(coordinate) {
        const source = map.getSource(JOURNEY_PROGRESS_POSITION_SOURCE_ID);
        if (source) {
          source.setData(progressPositionCollection(coordinate));
        }

        const hasCoordinate = Boolean(coordinate);
        if (hasCoordinate) {
          startPositionPulse();
        } else {
          stopPositionPulse();
          if (map.getLayer(JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID)) {
            map.setPaintProperty(
              JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
              'circle-opacity',
              0,
            );
            map.setPaintProperty(
              JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
              'circle-stroke-opacity',
              0,
            );
          }
        }
      }

      function routeDistanceMeters(a, b) {
        const toRadians = (degrees) => (degrees * Math.PI) / 180;
        const [lon1, lat1] = a;
        const [lon2, lat2] = b;
        const deltaLat = toRadians(lat2 - lat1);
        const deltaLon = toRadians(lon2 - lon1);
        const h =
          Math.sin(deltaLat / 2) ** 2 +
          Math.cos(toRadians(lat1)) *
            Math.cos(toRadians(lat2)) *
            Math.sin(deltaLon / 2) ** 2;
        return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
      }

      function pathMetrics(coordinates) {
        const cumulative = [0];
        for (let index = 1; index < coordinates.length; index += 1) {
          cumulative.push(
            cumulative[index - 1] +
              routeDistanceMeters(coordinates[index - 1], coordinates[index])
          );
        }
        return {
          coordinates,
          cumulative,
          lengthMeters: cumulative[cumulative.length - 1] || 0,
        };
      }

      function pointAtDistance(metrics, target) {
        const { coordinates, cumulative, lengthMeters } = metrics;
        if (!coordinates.length) {
          return null;
        }
        const distance = Math.min(Math.max(target, 0), lengthMeters);
        if (coordinates.length === 1 || lengthMeters <= 0) {
          return coordinates[0];
        }
        let low = 0;
        let high = cumulative.length - 2;
        while (low < high) {
          const middle = Math.floor((low + high) / 2);
          if (cumulative[middle + 1] < distance) {
            low = middle + 1;
          } else {
            high = middle;
          }
        }
        const start = cumulative[low];
        const end = cumulative[low + 1];
        const fraction = end > start ? (distance - start) / (end - start) : 0;
        return [
          coordinates[low][0] +
            (coordinates[low + 1][0] - coordinates[low][0]) * fraction,
          coordinates[low][1] +
            (coordinates[low + 1][1] - coordinates[low][1]) * fraction,
        ];
      }

      function pathFromProgress(data) {
        const lineFor = (kind) => {
          const feature = (data.route.features || []).find(
            (entry) => entry.properties && entry.properties.kind === kind
          );
          return (
            (feature && feature.geometry && feature.geometry.coordinates) || []
          );
        };
        const completed = lineFor('completed');
        const remaining = lineFor('remaining');
        return completed.length
          ? completed.concat(remaining.slice(1))
          : remaining;
      }

      function todayCollection(coordinates) {
        return {
          type: 'FeatureCollection',
          features:
            coordinates.length > 1
              ? [
                  {
                    type: 'Feature',
                    properties: { kind: 'today' },
                    geometry: { type: 'LineString', coordinates },
                  },
                ]
              : [],
        };
      }

      function segmentIndexFor(cumulative, distance) {
        let low = 0;
        let high = Math.max(cumulative.length - 2, 0);
        while (low < high) {
          const middle = Math.floor((low + high) / 2);
          if (cumulative[middle + 1] < distance) {
            low = middle + 1;
          } else {
            high = middle;
          }
        }
        return low;
      }

      function pointBetween(coordinates, cumulative, index, distance) {
        const start = cumulative[index];
        const end = cumulative[index + 1];
        const fraction = end > start ? (distance - start) / (end - start) : 0;
        return [
          coordinates[index][0] +
            (coordinates[index + 1][0] - coordinates[index][0]) * fraction,
          coordinates[index][1] +
            (coordinates[index + 1][1] - coordinates[index][1]) * fraction,
        ];
      }

      /** Sub-polyline between two distances, with interpolated boundaries. */
      function slicePath(metrics, fromMeters, toMeters) {
        const { coordinates, cumulative, lengthMeters } = metrics;
        if (!coordinates.length || lengthMeters <= 0) {
          return [];
        }
        const from = Math.min(Math.max(fromMeters, 0), lengthMeters);
        const to = Math.min(Math.max(toMeters, 0), lengthMeters);
        if (to <= from) {
          return [];
        }

        const startIndex = segmentIndexFor(cumulative, from);
        const endIndex = segmentIndexFor(cumulative, to);
        const points = [pointBetween(coordinates, cumulative, startIndex, from)];

        for (let index = startIndex + 1; index <= endIndex; index += 1) {
          if (cumulative[index] > from && cumulative[index] < to) {
            points.push(coordinates[index]);
          }
        }

        const end = pointBetween(coordinates, cumulative, endIndex, to);
        const last = points[points.length - 1];
        if (last[0] !== end[0] || last[1] !== end[1]) {
          points.push(end);
        }
        return points;
      }

      function animateProgress(data) {
        const metrics = pathMetrics(pathFromProgress(data));
        const total = metrics.lengthMeters;
        const target = total > 0 ? (data.positionFraction || 0) * total : 0;
        const todayStart =
          total > 0 ? (data.todayStartFraction || 0) * total : 0;

        if (positionAnimation) {
          cancelAnimationFrame(positionAnimation);
          positionAnimation = null;
        }

        function showTarget() {
          displayedDistance = total > 0 ? target : null;
          targetDistance = total > 0 ? target : null;
          const progressSource = map.getSource(JOURNEY_PROGRESS_SOURCE_ID);
          if (progressSource) {
            progressSource.setData(data.route);
          }
          const todaySource = map.getSource(JOURNEY_PROGRESS_TODAY_SOURCE_ID);
          if (todaySource) {
            todaySource.setData(data.today);
          }
          setProgressPosition(
            data.position.features[0]?.geometry?.coordinates ?? null
          );
        }

        if (!metrics.coordinates.length || total <= 0) {
          showTarget();
          return;
        }

        const from = displayedDistance === null ? target : displayedDistance;
        targetDistance = target;

        if (Math.abs(target - from) < 0.01 || target < from) {
          showTarget();
          return;
        }

        const startedAt = performance.now();
        const duration = 700;
        const frameInterval = 1000 / 30;
        let lastFrameAt = 0;

        function frame(timestamp) {
          const t = Math.min(Math.max((timestamp - startedAt) / duration, 0), 1);

          if (t < 1 && timestamp - lastFrameAt < frameInterval) {
            positionAnimation = requestAnimationFrame(frame);
            return;
          }

          lastFrameAt = timestamp;

          const eased = easeInOutCubic(t);
          const distance = from + (target - from) * eased;
          const todayCoordinates = slicePath(
            metrics,
            Math.min(todayStart, distance),
            distance
          );
          const todaySource = map.getSource(JOURNEY_PROGRESS_TODAY_SOURCE_ID);
          if (todaySource) {
            todaySource.setData(todayCollection(todayCoordinates));
          }
          setProgressPosition(pointAtDistance(metrics, distance));
          displayedDistance = distance;

          if (t < 1) {
            positionAnimation = requestAnimationFrame(frame);
          } else {
            positionAnimation = null;
            showTarget();
          }
        }

        positionAnimation = requestAnimationFrame(frame);
      }

      window.setJourneyProgress = function (data, bounds, center) {
        lastProgressData = data;
        animateProgress(data);
        if (data.active) {
          // Progress sections replace the plain walking line and endpoints.
          const routeSource = map.getSource(WALKING_ROUTE_SOURCE_ID);
          if (routeSource) {
            routeSource.setData({ type: 'FeatureCollection', features: [] });
          }
          const endpointSource = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);
          if (endpointSource) {
            endpointSource.setData({ type: 'FeatureCollection', features: [] });
          }
        } else if (lastRouteData) {
          const routeSource = map.getSource(WALKING_ROUTE_SOURCE_ID);
          if (routeSource) {
            routeSource.setData(lastRouteData.geometry);
          }
          const endpointSource = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);
          if (endpointSource) {
            endpointSource.setData(lastRouteData.endpoints);
          }
        }
        if (bounds) {
          map.fitBounds(bounds, { padding: FIT_PADDING, duration: 600, maxZoom: 15 });
        } else if (center) {
          map.easeTo({ center, duration: 700 });
        }
      };

      const markerInstances = {};
      const markerDragging = {};
      let editableMarkers = [];
      let markersDraggable = false;
      let selectedMarkerId = null;
      let suppressNextTap = false;
      let hasWalkingRoute = false;
      let routeRequested = false;

      function routeLineCoordinates() {
        const g = lastRouteData && lastRouteData.geometry;
        if (!g) return [];
        const features = g.type === 'FeatureCollection' ? (g.features || []) : (g.type === 'Feature' ? [g] : [{ geometry: g }]);
        let coords = [];
        features.forEach((f) => {
          const geom = f.geometry || f;
          if (!geom) return;
          if (geom.type === 'LineString') coords = coords.concat(geom.coordinates || []);
          if (geom.type === 'MultiLineString') (geom.coordinates || []).forEach((part) => { coords = coords.concat(part || []); });
        });
        return coords;
      }

      const lastSnapIndexByMarker = {};

      function nearestRoutePoint(lng, lat, markerId) {
        const coords = routeLineCoordinates();
        if (coords.length < 2) return null;
        const project = (i) => {
          const a = coords[i]; const b = coords[i+1];
          const ax=a[0], ay=a[1], bx=b[0], by=b[1];
          const dx = bx-ax, dy = by-ay;
          const len2 = dx*dx + dy*dy;
          let t = len2 ? ((lng-ax)*dx + (lat-ay)*dy) / len2 : 0;
          t = Math.max(0, Math.min(1, t));
          const px = ax + dx*t; const py = ay + dy*t;
          const d = (lng-px)*(lng-px) + (lat-py)*(lat-py);
          return { i, d, point: [px,py] };
        };

        let best = null;
        const prev = lastSnapIndexByMarker[markerId];
        if (Number.isInteger(prev)) {
          const start = Math.max(0, prev - 30);
          const end = Math.min(coords.length - 2, prev + 30);
          for (let i = start; i <= end; i++) {
            const cand = project(i);
            if (!best || cand.d < best.d) best = cand;
          }
          // allow far jump only if clearly closer
          let globalBest = best;
          for (let i = 0; i < coords.length - 1; i++) {
            if (i >= start && i <= end) continue;
            const cand = project(i);
            if (!globalBest || cand.d < globalBest.d) globalBest = cand;
          }
            // only jump if local best is very far away (pointer moved to a different route section)
          if (globalBest && best && best.d > 0.0000005 && globalBest.d < best.d * 0.05) {
            best = globalBest;
          }
        } else {
          for (let i = 0; i < coords.length - 1; i++) {
            const cand = project(i);
            if (!best || cand.d < best.d) best = cand;
          }
        }

        if (best) lastSnapIndexByMarker[markerId] = best.i;
        return best ? best.point : null;
      }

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

      function markerSize(kind) {
        const style = EDITABLE_MARKER_STYLE;
        if (kind === 'start' || kind === 'end') {
          return style.size;
        }
        return Math.max(12, Math.round(style.size * 0.7));
      }

      function applyMarkerAppearance(markerId, kind) {
        const instance = markerInstances[markerId];
        if (!instance) return;
        const el = instance.getElement();
        const style = EDITABLE_MARKER_STYLE;
        const size = markerSize(kind);
        el.style.width = size + 'px';
        el.style.height = size + 'px';
        el.style.backgroundColor = markerColor(kind);
        el.style.border = style.strokeWidth + 'px solid ' + style.strokeColor;
        el.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.45)';
        el.style.zIndex = '5';
        el.style.transformOrigin = 'center center';
        el.style.transition = 'none';
        if (!markerDragging[markerId]) el.style.transform = 'scale(1)';
      }

      function refreshMarkerColors() {
        editableMarkers.forEach((marker) => {
          applyMarkerAppearance(marker.id, marker.kind);
        });
      }

      function createMarkerElement(kind, markerId) {
        const style = EDITABLE_MARKER_STYLE;
        const label =
          kind === 'start'
            ? 'Starting point marker'
            : kind === 'end'
              ? 'Destination marker'
              : 'Stop marker';
        const element = document.createElement('div');
        element.style.boxSizing = 'border-box';
        element.style.borderRadius = '50%';
        element.style.cursor = 'grab';
        element.style.touchAction = 'none';
        element.setAttribute('role', 'button');
        element.setAttribute('tabindex', '0');
        element.setAttribute('aria-label', label);
        return element;
      }

      function setMarkerHandlers(mapInstance, marker, data) {
        const markerId = data.id;
        let suppressMarkerPress = false;
        let down = null;
        let moved = false;
        let lastDragEndAt = 0;
        let openTimeout = null;
        const el = marker.getElement();
        el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; moved = false; });
        el.addEventListener('pointermove', (e) => { if (!down) return; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) moved = true; });
        el.addEventListener('pointerup', () => { down = null; });
        el.addEventListener('pointercancel', () => { down = null; moved = false; });
        marker.on('drag', () => {
          moved = true;
          suppressMarkerPress = true;
          if (data.kind !== 'start' && data.kind !== 'end') {
            const ll = marker.getLngLat();
            const snapped = nearestRoutePoint(ll.lng, ll.lat, markerId);
            if (snapped) marker.setLngLat(snapped);
          }
          syncConnectorFromMarkers();
        });

        marker.on('dragstart', () => {
          markerDragging[markerId] = true;
          suppressMarkerPress = true;
          if (openTimeout) { clearTimeout(openTimeout); openTimeout = null; }
          const ll = marker.getLngLat();
          nearestRoutePoint(ll.lng, ll.lat, markerId);
          const el = marker.getElement();
          el.style.transition = 'transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)';
          el.style.transform = 'scale(1.35)';
          mapInstance.dragPan.disable();
          mapInstance.dragRotate.disable();
          mapInstance.touchZoomRotate.disable();
          mapInstance.doubleClickZoom.disable();
          mapInstance.getCanvas().style.cursor = 'grabbing';
          if (data.kind === 'start' || data.kind === 'end') {
            lastRouteData = {
              geometry: { type: 'FeatureCollection', features: [] },
              endpoints: { type: 'FeatureCollection', features: [] },
            };
            const source = mapInstance.getSource(WALKING_ROUTE_SOURCE_ID);
            if (source) {
              source.setData({ type: 'FeatureCollection', features: [] });
            }
          }
        });

        marker.on('dragend', () => {
          markerDragging[markerId] = false;
          delete lastSnapIndexByMarker[markerId];
          suppressMarkerPress = true;
          lastDragEndAt = Date.now();
          setTimeout(() => { suppressMarkerPress = false; }, 800);
          const el = marker.getElement();
          el.style.transition = 'transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)';
          el.style.transform = 'scale(1)';
          setTimeout(() => { el.style.transition = 'none'; }, 200);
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

        marker.getElement().addEventListener('click', (e) => {
          e.stopPropagation();
          const wasDragged = moved;
          moved = false; down = null;
          const recentlyDragged = Date.now() - lastDragEndAt < 800;
          if (wasDragged || recentlyDragged || markerDragging[markerId] || suppressMarkerPress) return;
          if (openTimeout) { clearTimeout(openTimeout); }
          openTimeout = setTimeout(() => {
            openTimeout = null;
            if (markerDragging[markerId] || suppressMarkerPress) return;
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'marker-press',
                kind: data.kind,
                id: markerId,
              }));
            }
          }, 100);
        });
      }

      window.setEditableMarkers = function (markers, draggable, selectedId) {
        editableMarkers = Array.isArray(markers) ? markers : [];
        markersDraggable = Boolean(draggable);
        selectedMarkerId = selectedId || null;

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
              element: createMarkerElement(data.kind, data.id),
              anchor: 'center',
              draggable: markersDraggable && data.kind !== 'start' && data.kind !== 'end',
            })
              .setLngLat([data.longitude, data.latitude])
              .addTo(map);
            setMarkerHandlers(map, instance, data);
            markerInstances[data.id] = instance;
            applyMarkerAppearance(data.id, data.kind);
          } else {
            instance.setDraggable(markersDraggable && data.kind !== 'start' && data.kind !== 'end');
            applyMarkerAppearance(data.id, data.kind);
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
  selectedMarkerId = null,
  progress = null,
  showAttribution = true,
  fitPadding = 32,
  onMarkerDragEnd = null,
  onMarkerPress = null,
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
  const selectedMarkerIdRef = useRef(selectedMarkerId);
  const progressRef = useRef(progress);
  const progressFocusRef = useRef(null);
  const lastProgressMetersRef = useRef(null);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  const onMarkerPressRef = useRef(onMarkerPress);
  const onMapTapRef = useRef(onMapTap);
  const onMapInteractionRef = useRef(onMapInteraction);
  const html = useMemo(
    () => buildMapHtml(basemap, rotationEnabled, showAttribution, fitPadding),
    [],
  );

  basemapRef.current = basemap;
  rotationEnabledRef.current = rotationEnabled;
  userLocationRef.current = userLocation;
  routeRef.current = route;
  routeRequestedRef.current = routeRequested;
  markersRef.current = markers;
  selectedMarkerIdRef.current = selectedMarkerId;
  progressRef.current = progress;
  onMarkerDragEndRef.current = onMarkerDragEnd;
  onMarkerPressRef.current = onMarkerPress;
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
        ${Boolean(onMarkerDragEndRef.current)},
        ${JSON.stringify(selectedMarkerIdRef.current ?? null)}
      );
    `);
  };

  const syncJourneyProgress = (force = false) => {
    const currentProgress = progressRef.current;
    const data = journeyProgressData(currentProgress);
    // Frame today's portion only when the map first appears or when today
    // goes from no steps to some steps. Adding more steps to an already
    // visible today track must not keep zooming the map out.
    const today = currentProgress?.segments?.today ?? [];
    const todaySteps = Number(currentProgress?.todaySteps);
    const hasToday = Number.isFinite(todaySteps)
      ? todaySteps > 0
      : today.length > 1;
    const previousHasToday = progressFocusRef.current;
    const isFirstProgress = Boolean(currentProgress) && previousHasToday === null;
    const todayJustStarted = previousHasToday === false && hasToday;
    const shouldFit =
      Boolean(currentProgress) && (force || isFirstProgress || todayJustStarted);
    const focusBounds = shouldFit
      ? progressFocusBounds(currentProgress) ?? routeRef.current?.bounds ?? null
      : null;

    progressFocusRef.current = currentProgress ? hasToday : null;

    // After the initial framing, follow the moving marker without changing
    // zoom. A new fit already centers the view, so skip centering then.
    const positionMeters = Number(currentProgress?.positionMeters);
    const previousPositionMeters = lastProgressMetersRef.current;
    const markerCoordinate = currentProgress?.position ?? null;
    const shouldCenter =
      !focusBounds &&
      Boolean(markerCoordinate) &&
      Number.isFinite(positionMeters) &&
      previousPositionMeters !== null &&
      positionMeters > previousPositionMeters + 1;

    lastProgressMetersRef.current =
      currentProgress && Number.isFinite(positionMeters)
        ? positionMeters
        : null;

    run(`
      window.setJourneyProgress && window.setJourneyProgress(
        ${JSON.stringify({ active: Boolean(currentProgress), ...data })},
        ${focusBounds ? JSON.stringify(focusBounds) : 'null'},
        ${shouldCenter ? JSON.stringify(markerCoordinate) : 'null'}
      );
    `);
  };

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => run('window.mapZoomIn && window.mapZoomIn();'),
      zoomOut: () => run('window.mapZoomOut && window.mapZoomOut();'),
      recenter: (bounds) =>
        run(
          `window.mapRecenter && window.mapRecenter(${JSON.stringify(
            bounds ?? null,
          )});`,
        ),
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
    // A new route starts a fresh map view, so the progress overlay may frame
    // itself again the next time it appears.
    progressFocusRef.current = null;
    lastProgressMetersRef.current = null;
    syncWalkingRoute();
  }, [route, markers]);

  useEffect(() => {
    syncRouteRequested();
  }, [routeRequested]);

  useEffect(() => {
    syncEditableMarkers();
  }, [markers, onMarkerDragEnd]);

  useEffect(() => {
    syncJourneyProgress();
  }, [progress]);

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
        syncJourneyProgress(true);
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
