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
  WALKING_ROUTE_SOURCE_ID,
  buildMapStyle,
  emptyWalkingRoute,
  startEndConnector,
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

function createMarkerElement(kind) {
  const style = EDITABLE_MARKER_STYLE;
  const element = document.createElement('div');

  element.style.boxSizing = 'border-box';
  element.style.width = `${style.size}px`;
  element.style.height = `${style.size}px`;
  element.style.borderRadius = '50%';
  element.style.backgroundColor = kind === 'start' ? style.startColor : style.endColor;
  element.style.border = `${style.strokeWidth}px solid ${style.strokeColor}`;
  element.style.boxShadow = '0 1px 4px rgba(0, 0, 0, 0.35)';
  element.style.cursor = 'grab';
  element.style.touchAction = 'none';
  element.setAttribute('role', 'button');
  element.setAttribute('tabindex', '0');
  element.setAttribute(
    'aria-label',
    kind === 'start' ? 'Starting point marker' : 'Destination marker',
  );

  return element;
}

/**
 * Web renderer: MapLibre GL JS mounted directly into a DOM container.
 */
export function MapRenderer({
  basemap = DEFAULT_BASEMAP_ID,
  userLocation = null,
  route = null,
  markers = null,
  onMarkerDragEnd = null,
  ref,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const basemapRef = useRef(basemap);
  const routeRef = useRef(route);
  const markersRef = useRef(markers);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  const markerInstancesRef = useRef({ start: null, end: null });
  const draggingRef = useRef({ start: false, end: false });

  basemapRef.current = basemap;
  routeRef.current = route;
  markersRef.current = markers;
  onMarkerDragEndRef.current = onMarkerDragEnd;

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
      style: buildMapStyle(),
      bounds: DEFAULT_MAP_BOUNDS,
      fitBoundsOptions: { padding: 24 },
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      markerInstancesRef.current.start?.remove();
      markerInstancesRef.current.end?.remove();
      markerInstancesRef.current = { start: null, end: null };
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

        const start = markerInstancesRef.current.start?.getLngLat();
        const end = markerInstancesRef.current.end?.getLngLat();

        source.setData(
          startEndConnector(
            start ? { longitude: start.lng, latitude: start.lat } : null,
            end ? { longitude: end.lng, latitude: end.lat } : null,
          ),
        );
      };

      ['start', 'end'].forEach((kind) => {
        const data = Array.isArray(markers)
          ? markers.find((marker) => marker.kind === kind)
          : null;
        let instance = markerInstancesRef.current[kind];

        if (!data) {
          instance?.remove();
          markerInstancesRef.current[kind] = null;
          return;
        }

        if (!instance) {
          instance = new MapLibreMarker({
            element: createMarkerElement(kind),
            anchor: 'center',
            draggable: Boolean(onMarkerDragEndRef.current),
          })
            .setLngLat([data.longitude, data.latitude])
            .addTo(map);

          instance.on('dragstart', () => {
            draggingRef.current[kind] = true;
            map.dragPan.disable();
            map.dragRotate.disable();
            map.touchZoomRotate.disable();
            map.doubleClickZoom.disable();
            map.getCanvas().style.cursor = 'grabbing';
            map.getSource(WALKING_ROUTE_SOURCE_ID)?.setData(emptyWalkingRoute());
          });

          instance.on('drag', syncConnector);

          instance.on('dragend', () => {
            draggingRef.current[kind] = false;
            map.dragPan.enable();
            map.dragRotate.enable();
            map.touchZoomRotate.enable();
            map.doubleClickZoom.enable();
            map.getCanvas().style.cursor = '';

            syncConnector();

            const position = instance.getLngLat();
            onMarkerDragEndRef.current?.({
              kind,
              latitude: position.lat,
              longitude: position.lng,
            });
          });

          markerInstancesRef.current[kind] = instance;
        } else {
          instance.setDraggable(Boolean(onMarkerDragEndRef.current));
          if (!draggingRef.current[kind]) {
            instance.setLngLat([data.longitude, data.latitude]);
          }
        }
      });

      syncConnector();
    };

    sync();
  }, [markers, onMarkerDragEnd]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const apply = () => {
      if (!applyBasemap(map, basemapRef.current)) {
        map.once('load', apply);
      }
    };
    apply();
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) {
      return;
    }

    const source = map.getSource(USER_LOCATION_SOURCE_ID);
    if (!source) {
      return;
    }

    source.setData(userLocationFeature(userLocation));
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

      const editable = Array.isArray(markers);
      const stops = editable ? markers : routeRef.current?.stops;

      endpoints.setData(
        stops?.length
          ? walkingRouteEndpoints(stops, {
              includeStart: !editable,
              includeEnd: !editable,
            })
          : emptyWalkingRoute(),
      );
    };

    apply();
  }, [markers, route]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
