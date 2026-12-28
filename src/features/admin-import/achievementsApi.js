import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { base64ToBytes, extensionFor } from '../profile/avatarUpload';

/**
 * Achievement catalog access (see supabase/migrations/0010_achievements.sql).
 *
 * Definitions live in `achievements` (reusable across routes); route
 * associations live in `official_route_achievements`, created by the
 * transactional create_official_route RPC for draft achievements and not
 * touched here. Artwork lives in the public `achievement-artwork` storage
 * bucket, following the avatars bucket convention.
 */

export const ACHIEVEMENT_ARTWORK_BUCKET = 'achievement-artwork';

const ACHIEVEMENT_SELECT =
  'id, name, description, image_path, exp_reward, trigger_type, trigger_amount, landmark_id, created_at, updated_at, landmark:official_route_landmarks!landmark_id(name)';

const ACHIEVEMENT_DRAFT_SELECT =
  'id, name, description, image_path, exp_reward, trigger_type, trigger_amount, landmark_id, created_at, updated_at, landmark:official_route_landmarks!landmark_id(name)';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }
  return supabase;
}

function friendlyError(error, fallback) {
  const message = error?.message ?? fallback;
  if (/achievements|achievement-artwork|schema cache|bucket/i.test(message)) {
    return new Error(
      'Achievement storage is not set up yet. Run supabase/migrations/0010_achievements.sql in the Supabase SQL Editor, then try again.',
    );
  }
  return new Error(message);
}

export function achievementImageUrl(imagePath) {
  if (!imagePath || !supabase) {
    return null;
  }
  const { data } = supabase.storage
    .from(ACHIEVEMENT_ARTWORK_BUCKET)
    .getPublicUrl(imagePath);
  return data?.publicUrl ?? null;
}

function mapAchievementRow(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    imagePath: row.image_path ?? null,
    imageUrl: achievementImageUrl(row.image_path),
    expReward: row.exp_reward,
    triggerType: row.trigger_type,
    triggerAmount: row.trigger_amount == null ? null : Number(row.trigger_amount),
    landmarkId: row.landmark_id ?? null,
    landmarkName: row.landmark?.name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAchievementDraftRow(row) {
  return {
    id: row.id,
    name: row.name ?? '',
    description: row.description ?? '',
    imagePath: row.image_path ?? null,
    imageUrl: achievementImageUrl(row.image_path),
    expReward: row.exp_reward == null ? null : Number(row.exp_reward),
    triggerType: row.trigger_type ?? '',
    triggerAmount: row.trigger_amount == null ? null : Number(row.trigger_amount),
    landmarkId: row.landmark_id ?? null,
    landmarkName: row.landmark?.name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeAchievementDraftPayload(values = {}) {
  const name = String(values.name ?? '').trim();
  const description = String(values.description ?? '').trim();
  const triggerType = String(values.triggerType ?? '').trim() || null;
  const landmarkId = values.landmarkId || null;

  const expRewardRaw = values.expReward;
  let expReward = null;
  if (expRewardRaw !== '' && expRewardRaw != null) {
    const parsed = Number(expRewardRaw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      expReward = Math.round(parsed);
    }
  }

  const amountRaw = values.triggerAmount;
  let triggerAmount = null;
  if (amountRaw !== '' && amountRaw != null) {
    const parsed = Number(amountRaw);
    if (Number.isFinite(parsed) && parsed > 0) {
      triggerAmount = parsed;
    }
  }

  return {
    name: name || null,
    description: description || null,
    image_path: values.imagePath ?? null,
    exp_reward: expReward,
    trigger_type: triggerType,
    trigger_amount: triggerAmount,
    landmark_id: landmarkId,
  };
}

/** Searchable catalog list (newest first). Empty search returns all. */
export async function fetchAchievements(search = '') {
  const client = requireClient();
  let query = client
    .from('achievements')
    .select(ACHIEVEMENT_SELECT)
    .order('created_at', { ascending: false })
    .limit(100);

  const term = String(search ?? '').trim();
  if (term) {
    query = query.ilike('name', `%${term.replace(/[%_]/g, '')}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw friendlyError(error, 'Could not load achievements.');
  }
  return (data ?? []).map(mapAchievementRow);
}

/** Persisted official landmarks, for standalone reach_landmark triggers. */
export async function fetchOfficialLandmarks() {
  const client = requireClient();
  const { data, error } = await client
    .from('official_route_landmarks')
    .select('id, name, route:official_routes(title)')
    .order('name')
    .limit(200);

  if (error) {
    throw friendlyError(error, 'Could not load landmarks.');
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    routeTitle: row.route?.title ?? null,
  }));
}

/**
 * Uploads picked artwork. `key` is a stable draft/achievement key so a
 * retried save upserts the same object instead of orphaning new files.
 * Returns { path, url }.
 */
export async function uploadAchievementArtwork(asset, key) {
  const client = requireClient();
  if (!asset?.base64) {
    throw new Error('Could not read the selected image.');
  }
  const mimeType = asset.mimeType || 'image/jpeg';
  const safeKey = String(key ?? '').replace(/[^a-zA-Z0-9-_]/g, '-');
  const path = `${safeKey || 'achievement'}.${extensionFor(mimeType)}`;
  const bytes = base64ToBytes(asset.base64);

  const { error } = await client.storage
    .from(ACHIEVEMENT_ARTWORK_BUCKET)
    .upload(path, bytes.buffer, { contentType: mimeType, upsert: true });

  if (error) {
    throw friendlyError(error, 'Could not upload the achievement image.');
  }
  return { path, url: achievementImageUrl(path) };
}

/** Creates a standalone catalog achievement (Admin Settings flow). */
export async function createCatalogAchievement({
  name,
  description,
  imagePath,
  expReward,
  triggerType,
  triggerAmount,
  landmarkId,
}) {
  const client = requireClient();
  const { data, error } = await client
    .from('achievements')
    .insert({
      name,
      description,
      image_path: imagePath ?? null,
      exp_reward: expReward,
      trigger_type: triggerType,
      trigger_amount: triggerAmount ?? null,
      landmark_id: landmarkId ?? null,
    })
    .select(ACHIEVEMENT_SELECT)
    .single();

  if (error) {
    throw friendlyError(error, 'Could not save the achievement.');
  }
  return mapAchievementRow(data);
}

/** Fetch a single catalog achievement by id. */
export async function fetchAchievementById(id) {
  const client = requireClient();
  const { data, error } = await client
    .from('achievements')
    .select(ACHIEVEMENT_SELECT)
    .eq('id', id)
    .single();

  if (error) {
    throw friendlyError(error, 'Could not load the achievement.');
  }
  return mapAchievementRow(data);
}

/** Update an existing catalog achievement. */
export async function updateCatalogAchievement(id, {
  name,
  description,
  imagePath,
  expReward,
  triggerType,
  triggerAmount,
  landmarkId,
}) {
  const client = requireClient();
  const { data, error } = await client
    .from('achievements')
    .update({
      name,
      description,
      image_path: imagePath ?? null,
      exp_reward: expReward,
      trigger_type: triggerType,
      trigger_amount: triggerAmount ?? null,
      landmark_id: landmarkId ?? null,
    })
    .eq('id', id)
    .select(ACHIEVEMENT_SELECT)
    .single();

  if (error) {
    throw friendlyError(error, 'Could not update the achievement.');
  }
  return mapAchievementRow(data);
}

/** Draft achievements (partial, work-in-progress). */
export async function fetchAchievementDrafts() {
  const client = requireClient();
  const { data, error } = await client
    .from('achievement_drafts')
    .select(ACHIEVEMENT_DRAFT_SELECT)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) {
    throw friendlyError(error, 'Could not load achievement drafts.');
  }
  return (data ?? []).map(mapAchievementDraftRow);
}

export async function fetchAchievementDraftById(id) {
  const client = requireClient();
  const { data, error } = await client
    .from('achievement_drafts')
    .select(ACHIEVEMENT_DRAFT_SELECT)
    .eq('id', id)
    .single();

  if (error) {
    throw friendlyError(error, 'Could not load the achievement draft.');
  }
  return mapAchievementDraftRow(data);
}

export async function createAchievementDraft(values) {
  const client = requireClient();
  const payload = normalizeAchievementDraftPayload(values);
  const { data, error } = await client
    .from('achievement_drafts')
    .insert(payload)
    .select(ACHIEVEMENT_DRAFT_SELECT)
    .single();

  if (error) {
    throw friendlyError(error, 'Could not save the achievement draft.');
  }
  return mapAchievementDraftRow(data);
}

export async function updateAchievementDraft(id, values) {
  const client = requireClient();
  const payload = normalizeAchievementDraftPayload(values);
  const { data, error } = await client
    .from('achievement_drafts')
    .update(payload)
    .eq('id', id)
    .select(ACHIEVEMENT_DRAFT_SELECT)
    .single();

  if (error) {
    throw friendlyError(error, 'Could not update the achievement draft.');
  }
  return mapAchievementDraftRow(data);
}

export async function deleteAchievementDraft(id) {
  const client = requireClient();
  const { error } = await client
    .from('achievement_drafts')
    .delete()
    .eq('id', id);

  if (error) {
    throw friendlyError(error, 'Could not delete the achievement draft.');
  }
}
