import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useImperativeHandle, useRef } from 'react';

import {
  BASEMAPS,
  BASEMAP_OPTIONS,
  DEFAULT_BASEMAP_ID,
  JOURNEY_BOUNDS,
  JOURNEY_FIRST_LAYER_ID,
  USER_LOCATION_SOURCE_ID,
  buildMapStyle,
  userLocationFeature,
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
      JOURNEY_FIRST_LAYER_ID,
    );
  }

  return true;
}

/**
 * Web renderer: MapLibre GL JS mounted directly into a DOM container.
 */
export function MapRenderer({ basemap = DEFAULT_BASEMAP_ID, userLocation = null, ref }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const basemapRef = useRef(basemap);

  basemapRef.current = basemap;

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => mapRef.current?.zoomIn(),
      zoomOut: () => mapRef.current?.zoomOut(),
      recenter: () =>
        mapRef.current?.fitBounds(JOURNEY_BOUNDS, { padding: 24, duration: 600 }),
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
      bounds: JOURNEY_BOUNDS,
      fitBoundsOptions: { padding: 24 },
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      mapRef.current = null;
      map.remove();
    };
  }, []);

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

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
