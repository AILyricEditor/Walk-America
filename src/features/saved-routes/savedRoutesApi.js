import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { mapSavedRouteRow } from './savedRouteMapping';

const TABLE = 'saved_routes';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }
  return supabase;
}

export async function fetchSavedRoutes() {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(mapSavedRouteRow);
}

export async function fetchSavedRoute(id) {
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
    throw new Error('Saved route not found.');
  }

  const mapped = mapSavedRouteRow(data);

  if (!mapped.route.geometry) {
    throw new Error('This saved route is missing its geometry.');
  }

  return mapped;
}

export async function saveRoute(payload) {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapSavedRouteRow(data);
}

export async function renameSavedRoute(id, name) {
  const trimmedName = String(name ?? '').trim();

  if (!trimmedName) {
    throw new Error('Enter a name for this route.');
  }

  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .update({ name: trimmedName })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapSavedRouteRow(data);
}

export async function deleteSavedRoute(id) {
  const client = requireClient();
  const { error } = await client.from(TABLE).delete().eq('id', id);

  if (error) {
    throw new Error(error.message);
  }

  return id;
}
