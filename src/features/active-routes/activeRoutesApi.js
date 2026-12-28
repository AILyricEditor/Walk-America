import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import {
  ACTIVE_ROUTE_STATUS,
  FINISHED_ROUTE_STATUSES,
  buildActiveRouteSnapshot,
  mapActiveRouteRow,
} from './activeRouteMapping';

const TABLE = 'active_routes';
const NAME_MAX_LENGTH = 120;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }
  return supabase;
}

function requireSavedRouteId(savedRoute) {
  const id = savedRoute?.id;

  if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
    throw new Error('Save this route before starting a journey.');
  }

  return id;
}

function normalizeFinalDistance(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const meters = Number(value);

  if (!Number.isFinite(meters) || meters < 0) {
    throw new Error('Final distance must be a non-negative number of meters.');
  }

  return Math.round(meters);
}

function startError(error) {
  if (error.code === '23505') {
    return new Error('This route already has an active journey.');
  }

  if (error.code === '23503') {
    return new Error('This saved route no longer exists.');
  }

  return new Error(error.message);
}

/** Journeys that are currently active, newest start first. */
export async function fetchCurrentRoutes() {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('*')
    .eq('status', ACTIVE_ROUTE_STATUS.ACTIVE)
    .order('started_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(mapActiveRouteRow);
}

/** Completed and given-up journeys, newest finish first. */
export async function fetchFinishedRoutes() {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('*')
    .in('status', FINISHED_ROUTE_STATUSES)
    .order('completed_at', { ascending: false, nullsFirst: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(mapActiveRouteRow);
}

export async function fetchActiveRoute(id) {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error('Journey not found.');
  }

  return mapActiveRouteRow(data);
}

/**
 * Starts a journey from a persisted saved route. The route is snapshotted at
 * this moment, so later edits or deletion of the saved route cannot change the
 * journey.
 */
export async function startActiveRoute(savedRoute) {
  const client = requireClient();
  const savedRouteId = requireSavedRouteId(savedRoute);
  const routeSnapshot = buildActiveRouteSnapshot(savedRoute);

  const { data, error } = await client
    .from(TABLE)
    .insert({
      saved_route_id: savedRouteId,
      route_snapshot: routeSnapshot,
    })
    .select('*')
    .single();

  if (error) {
    throw startError(error);
  }

  return mapActiveRouteRow(data);
}

/**
 * Renames a journey. The route snapshot is immutable, so the new name lives
 * in the active_routes.name column (migration 0008) and only affects display.
 */
export async function renameActiveRoute(id, name) {
  const trimmedName = String(name ?? '').trim();

  if (!trimmedName) {
    throw new Error('Enter a name for this journey.');
  }

  if (trimmedName.length > NAME_MAX_LENGTH) {
    throw new Error(
      `Journey name must be ${NAME_MAX_LENGTH} characters or fewer.`,
    );
  }

  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .update({ name: trimmedName })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error('Journey not found.');
  }

  return mapActiveRouteRow(data);
}

/**
 * Ends an active journey. finalDistanceMeters is the historical snapshot
 * calculated from Health Connect on the device; it is optional.
 */
export async function finishActiveRoute(
  id,
  { status, finalDistanceMeters = null } = {},
) {
  if (!FINISHED_ROUTE_STATUSES.includes(status)) {
    throw new Error('A journey can only finish as completed or abandoned.');
  }

  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .update({
      status,
      completed_at: new Date().toISOString(),
      final_distance_meters: normalizeFinalDistance(finalDistanceMeters),
    })
    .eq('id', id)
    .eq('status', ACTIVE_ROUTE_STATUS.ACTIVE)
    .select('*')
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error('This journey is no longer active.');
  }

  return mapActiveRouteRow(data);
}

/**
 * Atomically completes an active journey through the database function.
 * Returns null when the journey was already finished (for example by another
 * device), so callers can refresh without treating it as an error.
 */
export async function completeActiveRoute(id, finalDistanceMeters = null) {
  const client = requireClient();
  const { data, error } = await client.rpc('complete_active_route', {
    p_active_route_id: id,
    p_final_distance_meters: normalizeFinalDistance(finalDistanceMeters),
  });

  if (error) {
    throw new Error(error.message);
  }

  const row = Array.isArray(data) ? data[0] : data;

  return row ? mapActiveRouteRow(row) : null;
}

/**
 * Replaces a journey's progress snapshot with the latest real Health Connect
 * aggregate. Server-side RPC enforces owner/active checks and ignores stale
 * (older synced_at) updates.
 */
export async function syncActiveRouteProgress({
  id,
  stepsTotal,
  distanceMetersTotal,
  syncedAt,
}) {
  const client = requireClient();
  const steps = Number(stepsTotal);
  const distance = Number(distanceMetersTotal);

  if (!Number.isFinite(steps) || steps < 0) {
    throw new Error('stepsTotal must be a non-negative number.');
  }
  if (!Number.isFinite(distance) || distance < 0) {
    throw new Error('distanceMetersTotal must be a non-negative number.');
  }

  const { data, error } = await client.rpc('sync_active_route_progress', {
    p_active_route_id: id,
    p_steps_total: Math.round(steps),
    p_distance_meters_total: distance,
    p_synced_at: syncedAt ?? new Date().toISOString(),
  });

  if (error) {
    throw new Error(error.message);
  }

  const row = Array.isArray(data) ? data[0] : data;
  return row ? mapActiveRouteRow(row) : null;
}
