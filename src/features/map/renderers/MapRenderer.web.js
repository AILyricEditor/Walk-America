import {
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  Popup as MapLibrePopup,
  setWorkerUrl,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useImperativeHandle, useRef } from 'react';

import {
  BASEMAPS,
  BASEMAP_ANCHOR_LAYER_ID,
  BASEMAP_OPTIONS,
  DEFAULT_BASEMAP_ID,
  DEFAULT_MAP_BOUNDS,
  EDITABLE_MARKER_STYLE,
  JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
  JOURNEY_PROGRESS_POSITION_SOURCE_ID,
  JOURNEY_PROGRESS_SOURCE_ID,
  JOURNEY_PROGRESS_TODAY_SOURCE_ID,
  START_END_CONNECTOR_SOURCE_ID,
  USER_LOCATION_SOURCE_ID,
  WALKING_ENDPOINTS_SOURCE_ID,
  WALKING_END_LAYER_ID,
  WALKING_ROUTE_SOURCE_ID,
  WALKING_START_LAYER_ID,
  WALKING_WAYPOINT_LAYER_ID,
  basemapStyle,
  buildOverlayStyle,
  emptyWalkingRoute,
  journeyPathFromProgress,
  journeyPositionData,
  journeyProgressData,
  journeyTodayData,
  progressFocusBounds,
  stopsConnector,
  userLocationFeature,
  walkingRouteEndpoints,
} from '../mapConfig';
import {
  buildRouteMetrics,
  positionAtDistance,
  sliceRoute,
} from '../../active-routes/routeProgressGeometry';

const ROUTE_TOOLTIP_STYLE_ID = 'app-route-tooltip-style';
const ROUTE_TOOLTIP_CSS = `
.app-route-tooltip .maplibregl-popup-content {
  background: rgba(23, 24, 25, 0.96);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 8px;
  padding: 6px 9px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.38);
  cursor: pointer;
}
.app-route-tooltip:hover .maplibregl-popup-content {
  background: rgba(34, 36, 38, 0.98);
  border-color: rgba(255, 255, 255, 0.28);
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
`;

function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );
}

/** The tooltip body for one route. `open: false` renders nothing. */
function routeTooltipHtml({ title, content, open = true }) {
  if (!open) {
    return '';
  }

  return [
    `<div class="app-route-tooltip-title">${escapeHtml(title)}</div>`,
    `<div class="app-route-tooltip-content">${escapeHtml(content)}</div>`,
  ].join('');
}

function ensureRouteTooltipStyle() {
  if (
    typeof document === 'undefined' ||
    document.getElementById(ROUTE_TOOLTIP_STYLE_ID)
  ) {
    return;
  }

  const style = document.createElement('style');
  style.id = ROUTE_TOOLTIP_STYLE_ID;
  style.textContent = ROUTE_TOOLTIP_CSS;
  document.head.appendChild(style);
}

/**
 * Swaps the basemap source/layer in place. The map instance, camera, route,
 * and endpoint layers are left untouched.
 *
 * Returns false when the style has not installed the journey layers yet,
 * so the caller can retry once the map has loaded.
 */
function applyBasemap(map, basemapId) {
  const active = BASEMAPS[basemapId] ?? BASEMAPS[DEFAULT_BASEMAP_ID];

  if (!map.getLayer(BASEMAP_ANCHOR_LAYER_ID)) {
    return false;
  }

  // External vector styles (the street basemap) are loaded by URL, not as a
  // raster source inside the current style.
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
      BASEMAP_ANCHOR_LAYER_ID,
    );
  }

  return true;
}

/**
 * Adds the journey overlay sources/layers to the current style. Used after
 * switching to or from an external vector basemap style (dark), which replaces
 * the whole style document. Overlays go below the first symbol (label) layer
 * when the basemap has one. Idempotent: existing sources/layers are kept.
 */
function installOverlayLayers(map) {
  const overlay = buildOverlayStyle();
  const style = map.getStyle();

  if (!style) {
    return;
  }

  const firstSymbolId = style.layers.find((layer) => layer.type === 'symbol')?.id;

  Object.entries(overlay.sources).forEach(([id, source]) => {
    if (!map.getSource(id)) {
      map.addSource(id, source);
    }
  });

  overlay.layers.forEach((layer) => {
    if (!map.getLayer(layer.id)) {
      const beforeId = layer.type === 'line' ? firstSymbolId : undefined;
      map.addLayer(layer, beforeId);
    }
  });
}

/**
 * The dashed preview connector through the current marker positions. Empty
 * once a real route is drawn.
 */
function routeLineCoordinates(route) {
  const g = route?.geometry;
  if (!g) return [];
  const features = g.type === 'FeatureCollection' ? (g.features || []) : (g.type === 'Feature' ? [g] : [{ geometry: g }]);
  let coords = [];
  features.forEach((f) => {
    const geom = f?.geometry || f;
    if (!geom) return;
    if (geom.type === 'LineString') coords = coords.concat(geom.coordinates || []);
    if (geom.type === 'MultiLineString') (geom.coordinates || []).forEach((part) => { coords = coords.concat(part || []); });
  });
  return coords;
}

const lastSnapIndexByMarker = {};

function nearestRoutePoint(coords, lng, lat, markerId) {
  if (!coords || coords.length < 2) return null;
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
    let globalBest = best;
    for (let i = 0; i < coords.length - 1; i++) {
      if (i >= start && i <= end) continue;
      const cand = project(i);
      if (!globalBest || cand.d < globalBest.d) globalBest = cand;
    }
    if (globalBest && best && globalBest.d < best.d * 0.25) {
      best = globalBest;
    }
  } else {
    for (let i = 0; i < coords.length - 1; i++) {
      const cand = project(i);
      if (!best || cand.d < best.d) best = cand;
    }
  }

  if (best && markerId) lastSnapIndexByMarker[markerId] = best.i;
  return best ? best.point : null;
}

function computeConnectorCollection(markers, markerInstances, hasRoute) {
  if (hasRoute) {
    return emptyWalkingRoute();
  }

  const activeStops = (Array.isArray(markers) ? markers : [])
    .map((marker) => markerInstances[marker.id]?.getLngLat())
    .filter(Boolean)
    .map((position) => ({
      longitude: position.lng,
      latitude: position.lat,
    }))
    .filter(Boolean);

  return stopsConnector(activeStops);
}

/**
 * Enables or disables every rotation gesture (mouse right-drag / Ctrl-drag,
 * two-finger touch rotate, keyboard rotate) without affecting pan/zoom/pitch.
 */
function applyRotationSetting(map, rotationEnabled) {
  if (!map) {
    return;
  }

  if (rotationEnabled) {
    map.dragRotate.enable();
    map.touchZoomRotate.enableRotation();
    map.keyboard?.enableRotation();
  } else {
    map.dragRotate.disable();
    map.touchZoomRotate.disableRotation();
    map.keyboard?.disableRotation();
  }
}

const TAP_MOVE_THRESHOLD = 10;
const POSITION_ANIMATION_MS = 700;
// Marker and blue line are repainted at 30 fps; the map geometry is long and
// each frame only rebuilds today's short section.
const FRAME_INTERVAL_MS = 1000 / 30;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function markerColor(kind, hasRoute) {
  const style = EDITABLE_MARKER_STYLE;

  if (kind === 'start') {
    return style.startColor;
  }

  if (kind === 'end') {
    return hasRoute ? style.endColor : style.pendingColor;
  }

  return style.waypointColor;
}

function markerSize(kind) {
  const style = EDITABLE_MARKER_STYLE;
  if (kind === 'start' || kind === 'end') return style.size;
  return Math.max(12, Math.round(style.size * 0.7));
}

function applyMarkerAppearance(element, kind, hasRoute) {
  const style = EDITABLE_MARKER_STYLE;
  const size = markerSize(kind);
  element.style.width = `${size}px`;
  element.style.height = `${size}px`;
  element.style.backgroundColor = markerColor(kind, hasRoute);
  element.style.border = `${style.strokeWidth}px solid ${style.strokeColor}`;
  element.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.45)';
  element.style.zIndex = '5';
  element.style.transformOrigin = 'center center';
  element.style.transition = 'none';
  if (!element.dataset.dragging) element.style.transform = 'scale(1)';
  element.style.animation = 'none';
}

function createMarkerElement(kind, hasRoute) {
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
  applyMarkerAppearance(element, kind, hasRoute);
  return element;
}

/**
 * Web renderer: MapLibre GL JS mounted directly into a DOM container.
 */
export function MapRenderer({
  basemap = DEFAULT_BASEMAP_ID,
  rotationEnabled = false,
  userLocation = null,
  route = null,
  routeRequested = false,
  markers = null,
  selectedMarkerId = null,
  progress = null,
  tooltips = [],
  showAttribution = true,
  fitPadding = 32,
  onMarkerDragEnd = null,
  onMarkerPress = null,
  onMapTap = null,
  onMapInteraction = null,
  ref,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const basemapRef = useRef(basemap);
  const rotationEnabledRef = useRef(rotationEnabled);
  // Basemap whose style is currently loaded; differs from basemapRef while a
  // raster swap is still waiting for the style to load.
  const appliedBasemapRef = useRef(basemap);
  // Latest overlay data, so it can be restored after a style switch replaces
  // the whole style document (dark <-> raster).
  const userLocationCollectionRef = useRef(null);
  const routeGeometryRef = useRef(null);
  const progressDataRef = useRef(null);
  const progressFocusRef = useRef(null);
  const lastProgressMetersRef = useRef(null);
  const routeRef = useRef(route);
  const routeRequestedRef = useRef(routeRequested);
  const markersRef = useRef(markers);
  const selectedMarkerIdRef = useRef(selectedMarkerId);
  const progressRef = useRef(progress);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  const onMarkerPressRef = useRef(onMarkerPress);
  const onMapTapRef = useRef(onMapTap);
  const onMapInteractionRef = useRef(onMapInteraction);
  const tapSuppressedRef = useRef(false);
  const markerInstancesRef = useRef({});
  const tooltipPopupsRef = useRef({});
  const tooltipPressRef = useRef({});
  const draggingRef = useRef({});
  const displayedDistanceRef = useRef(null);
  const targetDistanceRef = useRef(null);
  const positionAnimationRef = useRef(null);
  const positionPulseRef = useRef(null);

  basemapRef.current = basemap;
  rotationEnabledRef.current = rotationEnabled;
  routeRef.current = route;
  routeRequestedRef.current = routeRequested;
  markersRef.current = markers;
  selectedMarkerIdRef.current = selectedMarkerId;
  progressRef.current = progress;
  onMarkerDragEndRef.current = onMarkerDragEnd;
  onMarkerPressRef.current = onMarkerPress;
  onMapTapRef.current = onMapTap;
  onMapInteractionRef.current = onMapInteraction;

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => mapRef.current?.zoomIn(),
      zoomOut: () => mapRef.current?.zoomOut(),
      recenter: (bounds) =>
        mapRef.current?.fitBounds(bounds ?? DEFAULT_MAP_BOUNDS, {
          padding: bounds ? fitPadding : 24,
          duration: 600,
        }),
    }),
    [fitPadding],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }

    // Metro doesn't emit MapLibre's worker chunk; public/ serves a synced copy.
    setWorkerUrl('/maplibre-gl-worker.mjs');

    const map = new MapLibreMap({
      container,
      style: basemapStyle(basemapRef.current),
      bounds: DEFAULT_MAP_BOUNDS,
      fitBoundsOptions: { padding: 24 },
      // The journey card shows attribution as static text instead of the
      // expandable "i" control.
      ...(showAttribution ? {} : { attributionControl: false }),
    });

    mapRef.current = map;

    // The compact attribution control starts expanded on load. Keep the "i"
    // button available but collapsed until the user taps it.
    const collapseAttribution = () => {
      const control = container.querySelector(
        '.maplibregl-ctrl-attrib.maplibregl-compact',
      );
      control?.classList.remove('maplibregl-compact-show');
      control?.removeAttribute('open');
    };
    collapseAttribution();
    map.once('load', collapseAttribution);

    // An external basemap style (dark) starts without our overlay layers, and
    // every style switch replaces the style document. Re-install the overlays
    // and restore their latest data whenever a style finishes loading. DOM
    // markers are unaffected by style switches.
    const restoreOverlayData = () => {
      installOverlayLayers(map);

      const userLocationSource = map.getSource(USER_LOCATION_SOURCE_ID);
      if (userLocationSource && userLocationCollectionRef.current) {
        userLocationSource.setData(userLocationCollectionRef.current);
      }

      map
        .getSource(WALKING_ROUTE_SOURCE_ID)
        ?.setData(routeGeometryRef.current ?? emptyWalkingRoute());

      const endpointsSource = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);
      if (endpointsSource) {
        // Editable markers are DOM markers, and a progress overlay replaces
        // the plain route, so the endpoint layer stays empty in both cases.
        const editable = Array.isArray(markersRef.current);
        const stops = editable || progressRef.current ? [] : routeRef.current?.stops;

        endpointsSource.setData(
          stops?.length ? walkingRouteEndpoints(stops) : emptyWalkingRoute(),
        );
      }

      if (progressDataRef.current) {
        map
          .getSource(JOURNEY_PROGRESS_SOURCE_ID)
          ?.setData(progressDataRef.current.route);
        map
          .getSource(JOURNEY_PROGRESS_TODAY_SOURCE_ID)
          ?.setData(progressDataRef.current.today);

        if (positionAnimationRef.current !== null) {
          cancelAnimationFrame(positionAnimationRef.current);
          positionAnimationRef.current = null;
        }

        displayedDistanceRef.current = targetDistanceRef.current;
        map
          .getSource(JOURNEY_PROGRESS_POSITION_SOURCE_ID)
          ?.setData(progressDataRef.current.position);
      }

      map
        .getSource(START_END_CONNECTOR_SOURCE_ID)
        ?.setData(
          computeConnectorCollection(
            markersRef.current,
            markerInstancesRef.current,
            Boolean(routeRef.current),
          ),
        );
    };

    map.on('style.load', restoreOverlayData);

    const tapState = { active: false, start: null, moved: false };
    const beginTap = (point) => {
      onMapInteractionRef.current?.();
      tapState.active = true;
      tapState.start = point;
      tapState.moved = false;
    };
    const moveTap = (point) => {
      if (tapState.active && tapState.start && point.dist(tapState.start) > TAP_MOVE_THRESHOLD) {
        tapState.moved = true;
      }
    };
    const endTap = () => {
      tapState.active = false;
    };

    map.on('mousedown', (event) => beginTap(event.point));
    map.on('mousemove', (event) => moveTap(event.point));
    map.on('mouseup', endTap);
    map.on('touchstart', (event) => beginTap(event.points[0]));
    map.on('touchmove', (event) => moveTap(event.points[0]));
    map.on('touchend', endTap);

    map.on('click', (event) => {
      const wasDrag = tapState.moved || tapSuppressedRef.current;
      tapState.moved = false;
      tapSuppressedRef.current = false;

      if (wasDrag) {
        return;
      }

      const target = event.originalEvent?.target;
      if (target?.closest?.('[aria-label$="marker"]')) {
        return;
      }

      const interactiveLayers = [
        WALKING_START_LAYER_ID,
        WALKING_WAYPOINT_LAYER_ID,
        WALKING_END_LAYER_ID,
      ].filter((layerId) => map.getLayer(layerId));

      if (
        interactiveLayers.length > 0 &&
        map.queryRenderedFeatures(event.point, { layers: interactiveLayers }).length > 0
      ) {
        return;
      }

      onMapTapRef.current?.({
        latitude: event.lngLat.lat,
        longitude: event.lngLat.lng,
      });
    });

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (positionAnimationRef.current !== null) {
        cancelAnimationFrame(positionAnimationRef.current);
        positionAnimationRef.current = null;
      }
      if (positionPulseRef.current !== null) {
        cancelAnimationFrame(positionPulseRef.current);
        positionPulseRef.current = null;
      }
      Object.values(markerInstancesRef.current).forEach((instance) =>
        instance?.remove(),
      );
      markerInstancesRef.current = {};
      mapRef.current = null;
      map.remove();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const sync = () => {
      const syncConnector = () => {
        const source = map.getSource(START_END_CONNECTOR_SOURCE_ID);
        if (!source) {
          return;
        }

        source.setData(
          computeConnectorCollection(
            markersRef.current,
            markerInstancesRef.current,
            Boolean(routeRef.current),
          ),
        );
      };

      const hasRoute = Boolean(routeRef.current) || routeRequestedRef.current;
      const currentMarkers = Array.isArray(markers) ? markers : [];
      const markerIds = currentMarkers.map((marker) => marker.id);

      Object.keys(markerInstancesRef.current).forEach((id) => {
        if (!markerIds.includes(id)) {
          markerInstancesRef.current[id].remove();
          delete markerInstancesRef.current[id];
        }
      });

      currentMarkers.forEach((data) => {
        const id = data.id;
        let instance = markerInstancesRef.current[id];

        if (!instance) {
          instance = new MapLibreMarker({
            element: createMarkerElement(data.kind, hasRoute),
            anchor: 'center',
            draggable: Boolean(onMarkerDragEndRef.current) && data.kind !== 'start' && data.kind !== 'end',
          })
            .setLngLat([data.longitude, data.latitude])
            .addTo(map);
          instance.__pressSuppressed = false;
          instance.__lastDragEndAt = 0;
          instance.__openTimeout = null;

          instance.on('dragstart', () => {
            draggingRef.current[id] = true;
            instance.__pressSuppressed = true;
            instance.__dragStartedAt = Date.now();
            if (instance.__openTimeout) { clearTimeout(instance.__openTimeout); instance.__openTimeout = null; }
            const ll = instance.getLngLat();
            nearestRoutePoint(routeLineCoordinates(routeRef.current), ll.lng, ll.lat, id);
            const el = instance.getElement();
            el.dataset.dragging = '1';
            el.style.transition = 'transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)';
            el.style.transform = 'scale(1.35)';
            map.dragPan.disable();
            map.dragRotate.disable();
            map.touchZoomRotate.disable();
            map.doubleClickZoom.disable();
            map.getCanvas().style.cursor = 'grabbing';
            if (data.kind === 'start' || data.kind === 'end') {
              routeGeometryRef.current = emptyWalkingRoute();
              map.getSource(WALKING_ROUTE_SOURCE_ID)?.setData(emptyWalkingRoute());
            }
          });

          instance.on('drag', () => {
            instance.__pressSuppressed = true;
            if (data.kind !== 'start' && data.kind !== 'end') {
              const ll = instance.getLngLat();
              const snapped = nearestRoutePoint(routeLineCoordinates(routeRef.current), ll.lng, ll.lat, id);
              if (snapped) instance.setLngLat(snapped);
            }
            syncConnector();
          });

          instance.on('dragend', () => {
            draggingRef.current[id] = false;
            delete lastSnapIndexByMarker[id];
            tapSuppressedRef.current = true;
            instance.__pressSuppressed = true;
            instance.__lastDragEndAt = Date.now();
            setTimeout(() => { instance.__pressSuppressed = false; }, 800);
            setTimeout(() => { tapSuppressedRef.current = false; }, 400);
            const el = instance.getElement();
            delete el.dataset.dragging;
            el.style.transition = 'transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)';
            el.style.transform = 'scale(1)';
            setTimeout(() => { el.style.transition = 'none'; }, 200);
            map.dragPan.enable();
            if (rotationEnabledRef.current) {
              map.dragRotate.enable();
            }
            map.touchZoomRotate.enable();
            if (!rotationEnabledRef.current) {
              map.touchZoomRotate.disableRotation();
            }
            map.doubleClickZoom.enable();
            map.getCanvas().style.cursor = '';

            syncConnector();

            const position = instance.getLngLat();
            onMarkerDragEndRef.current?.({
              kind: data.kind,
              id,
              latitude: position.lat,
              longitude: position.lng,
            });
          });

          const el = instance.getElement();
          if (!el.dataset.pressBound) {
            el.dataset.pressBound = '1';
            let down = null;
            let moved = false;
            el.addEventListener('pointerdown', (e) => { down = {x:e.clientX,y:e.clientY}; moved = false; });
            el.addEventListener('pointermove', (e) => { if (!down) return; if (Math.hypot(e.clientX-down.x, e.clientY-down.y) > 6) moved = true; });
            el.addEventListener('click', (e) => {
              e.stopPropagation();
              const markerId = id;
              const wasDragged = moved;
              moved = false; down = null;
              const recentlyDragged = Date.now() - (instance.__lastDragEndAt || 0) < 800;
              if (wasDragged || recentlyDragged || draggingRef.current[markerId] || instance.__pressSuppressed) return;
              if (instance.__openTimeout) { clearTimeout(instance.__openTimeout); }
              instance.__openTimeout = setTimeout(() => {
                instance.__openTimeout = null;
                if (draggingRef.current[markerId] || instance.__pressSuppressed) return;
                onMarkerPressRef.current?.({ kind: data.kind, id: markerId });
              }, 100);
            });
          }

          markerInstancesRef.current[id] = instance;
        } else {
          instance.setDraggable(Boolean(onMarkerDragEndRef.current) && data.kind !== 'start' && data.kind !== 'end');
          instance.getElement().style.backgroundColor = markerColor(data.kind, hasRoute);
          if (!draggingRef.current[id]) {
            instance.setLngLat([data.longitude, data.latitude]);
          }
        }
      });

      syncConnector();
    };

    sync();
  }, [markers, onMarkerDragEnd, route, routeRequested]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const target = basemapRef.current;
    const current = appliedBasemapRef.current;

    if (target === current) {
      return;
    }

    // Raster-to-raster swaps keep the style, camera, and overlay data.
    if (BASEMAPS[target]?.source && BASEMAPS[current]?.source) {
      const apply = () => {
        if (applyBasemap(map, basemapRef.current)) {
          appliedBasemapRef.current = basemapRef.current;
        } else {
          map.once('load', apply);
        }
      };
      apply();
      return;
    }

    // Switching to or from the external dark style replaces the whole style;
    // the style.load handler re-installs overlays and restores their data.
    appliedBasemapRef.current = target;
    map.setStyle(basemapStyle(target));
  }, [basemap]);

  // Runs on mount (initial setting) and whenever the setting changes.
  useEffect(() => {
    applyRotationSetting(mapRef.current, rotationEnabled);
  }, [rotationEnabled]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) {
      return;
    }

    const collection = userLocationFeature(userLocation);
    userLocationCollectionRef.current = collection;

    const source = map.getSource(USER_LOCATION_SOURCE_ID);
    if (!source) {
      return;
    }

    source.setData(collection);
    map.flyTo({
      center: [userLocation.longitude, userLocation.latitude],
      zoom: Math.max(map.getZoom(), 10),
      essential: true,
    });
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    // A new route starts a fresh map view, so the progress overlay may frame
    // itself again the next time it appears.
    progressFocusRef.current = null;
    lastProgressMetersRef.current = null;

    const apply = () => {
      const currentRoute = routeRef.current;
      // The progress overlay replaces the plain route line, but the route
      // bounds are still used to frame the map.
      routeGeometryRef.current = progressRef.current
        ? emptyWalkingRoute()
        : currentRoute?.geometry ?? emptyWalkingRoute();
      const source = map.getSource(WALKING_ROUTE_SOURCE_ID);

      if (!source) {
        map.once('load', apply);
        return;
      }

      source.setData(routeGeometryRef.current);

      if (currentRoute?.bounds) {
        map.fitBounds(currentRoute.bounds, { padding: fitPadding, duration: 600 });
      }
    };

    apply();
  }, [route]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const apply = () => {
      const endpoints = map.getSource(WALKING_ENDPOINTS_SOURCE_ID);

      if (!endpoints) {
        map.once('load', apply);
        return;
      }

      // Editable markers are rendered as draggable DOM markers, including
      // intermediate stops, so the endpoint circle layer stays empty for them.
      // A progress overlay also hides the plain endpoints.
      const editable = Array.isArray(markers);
      const stops =
        editable || progressRef.current ? [] : routeRef.current?.stops;

      endpoints.setData(
        stops?.length ? walkingRouteEndpoints(stops) : emptyWalkingRoute(),
      );
    };

    apply();
  }, [markers, route, progress]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const apply = () => {
      const progressSource = map.getSource(JOURNEY_PROGRESS_SOURCE_ID);
      const todaySource = map.getSource(JOURNEY_PROGRESS_TODAY_SOURCE_ID);
      const positionSource = map.getSource(
        JOURNEY_PROGRESS_POSITION_SOURCE_ID,
      );

      if (!progressSource || !todaySource || !positionSource) {
        map.once('load', apply);
        return;
      }

      const data = journeyProgressData(progress);
      progressDataRef.current = data;

      // Animate the marker and today's blue line along the actual route
      // polyline: the animation interpolates a distance, then looks up the
      // coordinate at that distance so it follows every bend instead of
      // cutting across them. Green/gray sections swap in at the end.
      const path = journeyPathFromProgress(data);
      const metrics = buildRouteMetrics(path);
      const totalMeters = metrics.lengthMeters;
      const targetDistance =
        totalMeters > 0 ? data.positionFraction * totalMeters : 0;
      const targetTodayStart =
        totalMeters > 0 ? data.todayStartFraction * totalMeters : 0;

      if (positionAnimationRef.current !== null) {
        cancelAnimationFrame(positionAnimationRef.current);
        positionAnimationRef.current = null;
      }

      const stopPulse = () => {
        if (positionPulseRef.current) {
          cancelAnimationFrame(positionPulseRef.current);
          positionPulseRef.current = null;
        }
      };
      const startPulse = () => {
        if (
          positionPulseRef.current ||
          !map.getLayer(JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID)
        ) {
          return;
        }
        const startedAt = performance.now();
        const frame = (now) => {
          if (!map.getLayer(JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID)) {
            positionPulseRef.current = null;
            return;
          }
          const t = ((now - startedAt) % 1600) / 1600;
          const pulse = Math.sin(Math.PI * t);
          map.setPaintProperty(
            JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
            'circle-radius',
            10 + t * 14,
          );
          map.setPaintProperty(
            JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
            'circle-opacity',
            0.28 * pulse,
          );
          map.setPaintProperty(
            JOURNEY_PROGRESS_POSITION_HALO_LAYER_ID,
            'circle-stroke-opacity',
            0.22 * pulse,
          );
          positionPulseRef.current = requestAnimationFrame(frame);
        };
        positionPulseRef.current = requestAnimationFrame(frame);
      };
      const syncPulse = (hasPosition) => {
        if (hasPosition) {
          startPulse();
        } else {
          stopPulse();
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
      };

      const showTarget = () => {
        displayedDistanceRef.current =
          totalMeters > 0 ? targetDistance : null;
        targetDistanceRef.current = totalMeters > 0 ? targetDistance : null;
        progressSource.setData(data.route);
        todaySource.setData(data.today);
        positionSource.setData(data.position);
        syncPulse(Boolean(data.position?.features?.[0]?.geometry?.coordinates));
      };

      if (!metrics.coordinates.length || totalMeters <= 0) {
        showTarget();
      } else {
        const fromDistance = displayedDistanceRef.current ?? targetDistance;
        targetDistanceRef.current = targetDistance;

        if (
          Math.abs(targetDistance - fromDistance) < 0.01 ||
          targetDistance < fromDistance
        ) {
          // First render, no movement, or a reset/source change: show the
          // actual position instead of animating backwards along the route.
          showTarget();
        } else {
          const startedAt = performance.now();
          let lastFrameAt = 0;
          const frame = (timestamp) => {
            const elapsed = Math.min(
              Math.max((timestamp - startedAt) / POSITION_ANIMATION_MS, 0),
              1,
            );

            // Repaint at ~30 fps; each frame only rebuilds today's short
            // section, never the whole route.
            if (elapsed < 1 && timestamp - lastFrameAt < FRAME_INTERVAL_MS) {
              positionAnimationRef.current = requestAnimationFrame(frame);
              return;
            }

            lastFrameAt = timestamp;

            const eased = easeInOutCubic(elapsed);
            const distance =
              fromDistance + (targetDistance - fromDistance) * eased;
            const today = sliceRoute(
              metrics,
              Math.min(targetTodayStart, distance),
              distance,
            );
            const point = positionAtDistance(metrics, distance);

            displayedDistanceRef.current = distance;
            todaySource.setData(journeyTodayData(today));

            if (point) {
              positionSource.setData(
                journeyPositionData(point.coordinate),
              );
            }

            if (elapsed < 1) {
              positionAnimationRef.current = requestAnimationFrame(frame);
            } else {
              positionAnimationRef.current = null;
              showTarget();
            }
          };

          positionAnimationRef.current = requestAnimationFrame(frame);
        }
      }

      // Frame today's portion only when the map first appears or when today
      // goes from no steps to some steps. Once today's track is already
      // visible, adding more steps must not keep zooming the map out.
      const today = progress?.segments?.today ?? [];
      const todaySteps = Number(progress?.todaySteps);
      const hasToday = Number.isFinite(todaySteps)
        ? todaySteps > 0
        : today.length > 1;
      const previousHasToday = progressFocusRef.current;
      const isFirstProgress = progress && previousHasToday === null;
      const todayJustStarted = previousHasToday === false && hasToday;
      const focusBounds =
        isFirstProgress || todayJustStarted
          ? progressFocusBounds(progress) ?? routeRef.current?.bounds ?? null
          : null;

      if (progress) {
        progressFocusRef.current = hasToday;
      } else {
        progressFocusRef.current = null;
      }

      if (focusBounds) {
        map.fitBounds(focusBounds, {
          padding: fitPadding,
          duration: 600,
          maxZoom: 15,
        });
      }

      // Once the route is framed, new steps should keep the moving marker
      // centered without changing the zoom. A fresh fit already centers the
      // view, so skip this on the same update.
      const positionMeters = Number(progress?.positionMeters);
      const previousPositionMeters = lastProgressMetersRef.current;
      const markerCoordinate = progress?.position ?? null;
      const hasNewSteps =
        !focusBounds &&
        Boolean(markerCoordinate) &&
        Number.isFinite(positionMeters) &&
        previousPositionMeters !== null &&
        positionMeters > previousPositionMeters + 1;

      lastProgressMetersRef.current =
        progress && Number.isFinite(positionMeters) ? positionMeters : null;

      if (hasNewSteps) {
        map.easeTo({
          center: markerCoordinate,
          duration: POSITION_ANIMATION_MS,
        });
      }

      // Swap the plain walking line for the progress sections.
      const routeSource = map.getSource(WALKING_ROUTE_SOURCE_ID);
      if (!progress) {
        routeGeometryRef.current =
          routeRef.current?.geometry ?? emptyWalkingRoute();
      } else {
        routeGeometryRef.current = emptyWalkingRoute();
      }
      routeSource?.setData(routeGeometryRef.current);

      if (progress) {
        map.getSource(WALKING_ENDPOINTS_SOURCE_ID)?.setData(emptyWalkingRoute());
      }
    };

    apply();
  }, [progress]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    ensureRouteTooltipStyle();
    const active = tooltipPopupsRef.current;
    const ids = new Set();

    const pressHandlers = tooltipPressRef.current;

    (tooltips ?? []).forEach((tooltip) => {
      if (!tooltip?.id || !tooltip.coordinates || tooltip.open === false) {
        return;
      }

      ids.add(tooltip.id);
      const hasPress = typeof tooltip.onPress === 'function';
      pressHandlers[tooltip.id] = hasPress ? tooltip.onPress : null;
      let popup = active[tooltip.id];

      // `setHTML` must run before `getElement`: MapLibre creates the popup's
      // DOM container in `setDOMContent`/`_update`, and `_update` returns early
      // while `_content` is still unset.
      if (!popup) {
        popup = new MapLibrePopup({
          closeButton: false,
          closeOnClick: false,
          anchor: 'bottom',
          offset: 10,
          maxWidth: '240px',
          className: 'app-route-tooltip',
          focusAfterOpen: false,
        })
          .setLngLat(tooltip.coordinates)
          .setHTML(routeTooltipHtml(tooltip))
          .addTo(map);
        active[tooltip.id] = popup;
        // The popup container has `pointer-events: none` and its content has
        // `pointer-events: auto`; clicks on the content bubble to the container.
        const popupEl = popup.getElement();
        if (popupEl) {
          popupEl.addEventListener('click', (event) => {
            const handler = pressHandlers[tooltip.id];
            if (!handler) {
              return;
            }
            event.stopPropagation();
            handler();
          });
        }
      } else {
        popup.setLngLat(tooltip.coordinates);
        popup.setHTML(routeTooltipHtml(tooltip));
      }

      const contentEl = popup.getElement()?.querySelector(
        '.maplibregl-popup-content',
      );
      if (contentEl) {
        contentEl.style.cursor = hasPress ? 'pointer' : 'default';
        if (hasPress) {
          contentEl.setAttribute('role', 'button');
          contentEl.setAttribute('tabindex', '0');
        } else {
          contentEl.removeAttribute('role');
          contentEl.removeAttribute('tabindex');
        }
      }
    });

    Object.keys(active).forEach((id) => {
      if (!ids.has(id)) {
        active[id].remove();
        delete active[id];
        delete pressHandlers[id];
      }
    });
  }, [tooltips]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
