import {
  buildSavedRoutePayload,
  mapSavedRouteRow,
} from '../saved-routes/savedRouteMapping';

export const ACTIVE_ROUTE_STATUS = Object.freeze({
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ABANDONED: 'abandoned',
});

export const ACTIVE_ROUTE_STATUS_LABELS = Object.freeze({
  [ACTIVE_ROUTE_STATUS.ACTIVE]: 'Current',
  [ACTIVE_ROUTE_STATUS.COMPLETED]: 'Completed',
  [ACTIVE_ROUTE_STATUS.ABANDONED]: 'Given Up',
});

/** Statuses that belong in Finished Routes. */
export const FINISHED_ROUTE_STATUSES = Object.freeze([
  ACTIVE_ROUTE_STATUS.COMPLETED,
  ACTIVE_ROUTE_STATUS.ABANDONED,
]);

/**
 * Copies everything a journey needs into route_snapshot.
 *
 * The snapshot has the same shape as a saved_routes row (minus ownership and
 * timestamps), so a journey can still be opened, mapped and displayed after
 * the original saved route is edited or deleted.
 */
export function buildActiveRouteSnapshot(savedRoute) {
  const stops = [
    savedRoute?.startingLocation,
    ...(savedRoute?.waypoints ?? []),
    savedRoute?.destinationLocation,
  ].filter(Boolean);

  return buildSavedRoutePayload({
    name: savedRoute?.name,
    route: savedRoute?.route,
    stops,
  });
}

/**
 * Maps an active_routes row to the same shape as a saved route, plus the
 * journey lifecycle fields. The route data always comes from the snapshot,
 * never from the saved route that started the journey.
 */
export function mapActiveRouteRow(row) {
  if (!row?.id || !row?.route_snapshot?.name) {
    throw new Error('Journey data is incomplete.');
  }

  const savedRoute = mapSavedRouteRow({
    ...row.route_snapshot,
    id: row.saved_route_id ?? row.id,
    created_at: row.created_at,
    updated_at: row.created_at,
  });

  return {
    ...savedRoute,
    // A renamed journey keeps its snapshot untouched; the column wins.
    name: row.name ?? savedRoute.name,
    id: row.id,
    savedRouteId: row.saved_route_id,
    status: row.status,
    statusLabel: ACTIVE_ROUTE_STATUS_LABELS[row.status] ?? row.status,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    finalDistanceMeters: row.final_distance_meters,
    progressStepsTotal: row.progress_steps_total ?? null,
    progressDistanceMetersTotal: row.progress_distance_meters_total ?? null,
    progressSyncedAt: row.progress_synced_at ?? null,
    createdAt: row.created_at,
    snapshot: row.route_snapshot,
  };
}
