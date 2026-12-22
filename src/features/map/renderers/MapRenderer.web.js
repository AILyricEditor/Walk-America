import { Map as MapLibreMap, Marker as MapLibreMarker, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useImperativeHandle, useRef } from 'react';

import {
  BASEMAPS,
  BASEMAP_ANCHOR_LAYER_ID,
  BASEMAP_OPTIONS,
  DEFAULT_BASEMAP_ID,
  DEFAULT_MAP_BOUNDS,
  EDITABLE_MARKER_STYLE,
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
  stopsConnector,
  userLocationFeature,
  walkingRouteEndpoints,
} from '../mapConfig';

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
      map.addLayer(layer, firstSymbolId);
    }
  });
}

/**
 * The dashed preview connector through the current marker positions. Empty
 * once a real route is drawn.
 */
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

function createMarkerElement(kind, hasRoute) {
  const style = EDITABLE_MARKER_STYLE;
  const color = markerColor(kind, hasRoute);
  const label =
    kind === 'start'
      ? 'Starting point marker'
      : kind === 'end'
        ? 'Destination marker'
        : 'Stop marker';
  const element = document.createElement('div');
  element.style.boxSizing = 'border-box';
  element.style.width = `${style.size}px`;
  element.style.height = `${style.size}px`;
  element.style.borderRadius = '50%';
  element.style.backgroundColor = color;
  element.style.border = `${style.strokeWidth}px solid ${style.strokeColor}`;
  element.style.boxShadow = '0 1px 4px rgba(0, 0, 0, 0.35)';
  element.style.cursor = 'grab';
  element.style.touchAction = 'none';
  element.setAttribute('role', 'button');
  element.setAttribute('tabindex', '0');
  element.setAttribute('aria-label', label);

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
  onMarkerDragEnd = null,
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
  const routeRef = useRef(route);
  const routeRequestedRef = useRef(routeRequested);
  const markersRef = useRef(markers);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  const onMapTapRef = useRef(onMapTap);
  const onMapInteractionRef = useRef(onMapInteraction);
  const tapSuppressedRef = useRef(false);
  const markerInstancesRef = useRef({});
  const draggingRef = useRef({});

  basemapRef.current = basemap;
  rotationEnabledRef.current = rotationEnabled;
  routeRef.current = route;
  routeRequestedRef.current = routeRequested;
  markersRef.current = markers;
  onMarkerDragEndRef.current = onMarkerDragEnd;
  onMapTapRef.current = onMapTap;
  onMapInteractionRef.current = onMapInteraction;

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => mapRef.current?.zoomIn(),
      zoomOut: () => mapRef.current?.zoomOut(),
      recenter: () =>
        mapRef.current?.fitBounds(DEFAULT_MAP_BOUNDS, { padding: 24, duration: 600 }),
    }),
    [],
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
    });

    mapRef.current = map;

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
        // Editable markers are DOM markers, so the endpoint layer stays empty.
        const editable = Array.isArray(markersRef.current);
        const stops = editable ? [] : routeRef.current?.stops;

        endpointsSource.setData(
          stops?.length ? walkingRouteEndpoints(stops) : emptyWalkingRoute(),
        );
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
            draggable: Boolean(onMarkerDragEndRef.current),
          })
            .setLngLat([data.longitude, data.latitude])
            .addTo(map);

          instance.on('dragstart', () => {
            draggingRef.current[id] = true;
            map.dragPan.disable();
            map.dragRotate.disable();
            map.touchZoomRotate.disable();
            map.doubleClickZoom.disable();
            map.getCanvas().style.cursor = 'grabbing';
            routeGeometryRef.current = emptyWalkingRoute();
            map.getSource(WALKING_ROUTE_SOURCE_ID)?.setData(emptyWalkingRoute());
          });

          instance.on('drag', syncConnector);

          instance.on('dragend', () => {
            draggingRef.current[id] = false;
            tapSuppressedRef.current = true;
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

          markerInstancesRef.current[id] = instance;
        } else {
          instance.setDraggable(Boolean(onMarkerDragEndRef.current));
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

    const apply = () => {
      const currentRoute = routeRef.current;
      routeGeometryRef.current = currentRoute?.geometry ?? emptyWalkingRoute();
      const source = map.getSource(WALKING_ROUTE_SOURCE_ID);

      if (!source) {
        map.once('load', apply);
        return;
      }

      source.setData(currentRoute?.geometry ?? emptyWalkingRoute());

      if (currentRoute?.bounds) {
        map.fitBounds(currentRoute.bounds, { padding: 32, duration: 600 });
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
      const editable = Array.isArray(markers);
      const stops = editable ? [] : routeRef.current?.stops;

      endpoints.setData(
        stops?.length ? walkingRouteEndpoints(stops) : emptyWalkingRoute(),
      );
    };

    apply();
  }, [markers, route]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
