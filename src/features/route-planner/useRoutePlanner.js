import { useRef, useState } from 'react';

import { reverseGeocode } from './geocoding';
import { useWalkingRoute } from './useWalkingRoute';

/**
 * Shared route-planning state used by the Route Planner screen and the Map
 * tab. Keeps the location fields, map markers, and routing request in sync.
 */
export function useRoutePlanner() {
  const nextWaypointId = useRef(1);
  const reverseRequestRef = useRef({});
  const [startingLocation, setStartingLocation] = useState(null);
  const [destinationLocation, setDestinationLocation] = useState(null);
  const [waypoints, setWaypoints] = useState([]);
  const [status, setStatus] = useState(null);
  const [restoredRoute, setRestoredRoute] = useState(null);
  const routeMutation = useWalkingRoute();

  const route =
    restoredRoute ?? (routeMutation.isSuccess ? routeMutation.data : null);

  const resetRoute = () => {
    routeMutation.reset();
    setStatus(null);
    setRestoredRoute(null);
  };

  const loadSavedRoute = (saved) => {
    setStartingLocation(saved.startingLocation);
    setDestinationLocation(saved.destinationLocation);
    setWaypoints(
      saved.waypoints.map((location, index) => ({
        id: `${saved.id}-${index}`,
        location,
      })),
    );
    setRestoredRoute(saved.route);
    setStatus(null);
    routeMutation.reset();
  };

  const handleStartChange = (location) => {
    setStartingLocation(location);
    resetRoute();
  };

  const handleDestinationChange = (location) => {
    setDestinationLocation(location);
    resetRoute();
  };

  const handleWaypointChange = (id, location) => {
    setWaypoints((current) =>
      current.map((waypoint) =>
        waypoint.id === id ? { ...waypoint, location } : waypoint,
      ),
    );
    resetRoute();
  };

  const handleAddWaypoint = () => {
    setWaypoints((current) => [
      ...current,
      { id: nextWaypointId.current, location: null },
    ]);
    nextWaypointId.current += 1;
    resetRoute();
  };

  const handleRemoveWaypoint = (id) => {
    setWaypoints((current) => current.filter((waypoint) => waypoint.id !== id));
    resetRoute();
  };

  const handleMoveWaypoint = (index, offset) => {
    setWaypoints((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) {
        return current;
      }

      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    resetRoute();
  };

  const handleCreateRoute = () => {
    if (!startingLocation || !destinationLocation) {
      setStatus({
        type: 'error',
        message: 'Select a starting point and destination from the search results.',
      });
      return;
    }

    if (waypoints.some((waypoint) => !waypoint.location)) {
      setStatus({
        type: 'error',
        message: 'Select a location for every stop, or remove the empty stop.',
      });
      return;
    }

    setStatus(null);
    setRestoredRoute(null);
    routeMutation.mutate({
      start: startingLocation,
      destination: destinationLocation,
      waypoints: waypoints.map((waypoint) => waypoint.location),
    });
  };

  const handleChangeLocations = () => {
    resetRoute();
  };

  const handleClearRoute = () => {
    resetRoute();
    setStartingLocation(null);
    setDestinationLocation(null);
    setWaypoints([]);
  };

  const markers = [
    startingLocation
      ? {
          id: 'start',
          kind: 'start',
          latitude: startingLocation.latitude,
          longitude: startingLocation.longitude,
        }
      : null,
    ...waypoints
      .filter((waypoint) => waypoint.location)
      .map((waypoint) => ({
        id: `waypoint-${waypoint.id}`,
        kind: 'waypoint',
        latitude: waypoint.location.latitude,
        longitude: waypoint.location.longitude,
      })),
    destinationLocation
      ? {
          id: 'end',
          kind: 'end',
          latitude: destinationLocation.latitude,
          longitude: destinationLocation.longitude,
        }
      : null,
  ].filter(Boolean);

  const stops = [
    startingLocation,
    ...waypoints.map((waypoint) => waypoint.location),
    destinationLocation,
  ].filter(Boolean);

  /**
   * Moves a start, end, or intermediate stop marker and keeps the matching
   * text field, marker, and routing inputs on the same coordinates.
   */
  const applyDroppedLocation = (target, latitude, longitude) => {
    const requestKey =
      target.kind === 'waypoint' ? `waypoint-${target.waypointId}` : target.kind;
    const requestId = (reverseRequestRef.current[requestKey] ?? 0) + 1;
    reverseRequestRef.current[requestKey] = requestId;

    const currentLocation =
      target.kind === 'start'
        ? startingLocation
        : target.kind === 'end'
          ? destinationLocation
          : waypoints.find((waypoint) => waypoint.id === target.waypointId)
              ?.location ?? null;

    const droppedLocation = {
      ...(currentLocation ?? {}),
      id: `dropped-${requestKey}-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
      name: currentLocation?.name ?? 'Dropped pin',
      description: currentLocation?.description ?? '',
      latitude,
      longitude,
    };

    if (target.kind === 'start') {
      setStartingLocation(droppedLocation);
    } else if (target.kind === 'end') {
      setDestinationLocation(droppedLocation);
    } else {
      setWaypoints((current) =>
        current.map((waypoint) =>
          waypoint.id === target.waypointId
            ? { ...waypoint, location: droppedLocation }
            : waypoint,
        ),
      );
    }

    resetRoute();

    reverseGeocode({ latitude, longitude })
      .then((resolved) => {
        if (!resolved || reverseRequestRef.current[requestKey] !== requestId) {
          return;
        }

        const updateLocation = (current) => {
          if (
            !current ||
            current.latitude !== latitude ||
            current.longitude !== longitude
          ) {
            return current;
          }

          return {
            ...current,
            name: resolved.name,
            description: resolved.description,
          };
        };

        if (target.kind === 'start') {
          setStartingLocation(updateLocation);
        } else if (target.kind === 'end') {
          setDestinationLocation(updateLocation);
        } else {
          setWaypoints((current) =>
            current.map((waypoint) =>
              waypoint.id === target.waypointId && waypoint.location
                ? { ...waypoint, location: updateLocation(waypoint.location) }
                : waypoint,
            ),
          );
        }
      })
      .catch(() => {
        // Keep the previous label and the dropped coordinates.
      });
  };

  const handleMarkerDragEnd = ({ kind, id, latitude, longitude }) => {
    if (kind === 'waypoint') {
      const waypointId = String(id ?? '').startsWith('waypoint-')
        ? String(id).slice('waypoint-'.length)
        : null;
      const waypoint = waypoints.find(
        (item) => String(item.id) === waypointId,
      );

      if (!waypoint) {
        return;
      }

      applyDroppedLocation(
        { kind: 'waypoint', waypointId: waypoint.id },
        latitude,
        longitude,
      );
      return;
    }

    applyDroppedLocation({ kind }, latitude, longitude);
  };

  const handleMapTap = ({ latitude, longitude }) => {
    if (!startingLocation) {
      applyDroppedLocation({ kind: 'start' }, latitude, longitude);
      return;
    }

    // Every further tap turns the previous endpoint into an intermediate stop
    // and sets the new endpoint.
    if (destinationLocation) {
      const stopLocation = destinationLocation;
      setWaypoints((current) => [
        ...current,
        { id: nextWaypointId.current, location: stopLocation },
      ]);
      nextWaypointId.current += 1;
    }

    applyDroppedLocation({ kind: 'end' }, latitude, longitude);
  };

  return {
    startingLocation,
    destinationLocation,
    waypoints,
    status,
    restoredRoute,
    routeMutation,
    route,
    markers,
    stops,
    resetRoute,
    loadSavedRoute,
    handleStartChange,
    handleDestinationChange,
    handleWaypointChange,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleMoveWaypoint,
    handleCreateRoute,
    handleChangeLocations,
    handleClearRoute,
    handleMarkerDragEnd,
    handleMapTap,
  };
}
