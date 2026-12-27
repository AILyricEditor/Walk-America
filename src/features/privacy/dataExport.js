import { Platform, Share } from 'react-native';

import { isSupabaseConfigured, supabase } from '../../lib/supabase';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Data export is unavailable until Supabase is configured.',
    );
  }

  return supabase;
}

/** Reads the signed-in user's rows; RLS restricts every query to them. */
async function fetchOwnedRows(table, orderColumn) {
  const { data, error } = await requireClient()
    .from(table)
    .select('*')
    .order(orderColumn, { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

/**
 * Collects the account data Walk the World stores in Supabase. Health
 * Connect data is deliberately described instead of copied: the app never
 * stores step history, so there is nothing to export from its database.
 */
export async function buildAccountExport({ user, profile }) {
  if (!user?.id) {
    throw new Error('Sign in to export your data.');
  }

  const [savedRoutes, journeys] = await Promise.all([
    fetchOwnedRows('saved_routes', 'created_at'),
    fetchOwnedRows('active_routes', 'created_at'),
  ]);

  return {
    format: 'walk-the-world-account-export',
    version: 1,
    exported_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email ?? null,
      created_at: user.created_at ?? null,
    },
    profile: profile ?? null,
    saved_routes: savedRoutes,
    journeys,
    health_connect: {
      included: false,
      stored_by_walk_the_world: false,
      note: 'Daily steps and walking history are read from Health Connect on your device and are not stored in your Walk the World account. Export or manage them from Health Connect.',
    },
  };
}

export function serializeExport(data) {
  return JSON.stringify(data, null, 2);
}

export function exportFileName(date = new Date()) {
  return `walk-the-world-export-${date.toISOString().slice(0, 10)}.json`;
}

/**
 * Downloads the export on web and opens the native share sheet elsewhere.
 * Returns 'downloaded', 'shared' or 'cancelled'.
 */
export async function deliverExport(json, fileName) {
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    return 'downloaded';
  }

  const result = await Share.share({
    title: 'Walk the World data export',
    message: json,
  });

  return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
}
