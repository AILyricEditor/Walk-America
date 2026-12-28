import { supabase } from '../../lib/supabase';

export const PROFILE_COLUMNS =
  'id, display_name, avatar_url, bio, stride_length_meters, onboarding_step, onboarding_completed_at, created_at, updated_at';

function requireClient() {
  if (!supabase) {
    throw new Error('Your profile is unavailable until Supabase is configured.');
  }

  return supabase;
}

function displayNameForUser(user) {
  return (
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'Walker'
  );
}

/**
 * Reads the profile row for a user, creating the row if an older account
 * predates the database trigger. The profiles table remains the single source
 * of profile data.
 */
export async function fetchOrCreateProfile(user) {
  const client = requireClient();
  const { data, error } = await client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    return data;
  }

  const { data: inserted, error: insertError } = await client
    .from('profiles')
    .insert({
      id: user.id,
      display_name: displayNameForUser(user),
    })
    .select(PROFILE_COLUMNS)
    .single();

  if (!insertError) {
    return inserted;
  }

  // A concurrent request may have created the row first.
  if (insertError.code === '23505') {
    const { data: existing, error: retryError } = await client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', user.id)
      .single();

    if (retryError) {
      throw retryError;
    }

    return existing;
  }

  throw insertError;
}

/**
 * Admin status lives in its own table so a profile update can never grant it.
 * RLS only lets a signed-in user read their own row.
 */
export async function fetchIsAdmin(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return Boolean(data);
}

export async function updateProfile(userId, updates) {
  const client = requireClient();
  const { data, error } = await client
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function saveOnboardingStep(userId, step) {
  return updateProfile(userId, { onboarding_step: step });
}

export async function completeOnboarding(userId) {
  return updateProfile(userId, {
    onboarding_step: 4,
    onboarding_completed_at: new Date().toISOString(),
  });
}
