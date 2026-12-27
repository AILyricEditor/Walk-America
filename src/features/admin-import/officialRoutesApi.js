import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { uploadAchievementArtwork } from './achievementsApi';

/**
 * Saves an official route (with landmarks and achievements) through the
 * transactional `create_official_route` RPC (see
 * supabase/migrations/0010_achievements.sql, which extends the Phase 1
 * 0009 function). The server function checks administrator status again
 * and inserts everything in a single transaction, resolving draft landmark
 * ids to persisted ids. On failure the caller keeps the whole draft.
 *
 * Artwork for achievements created in the draft is uploaded first under a
 * stable draft key (so retries upsert the same object); the RPC then stores
 * only the resulting storage path.
 */
export async function createOfficialRoute({ title, description, draft }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }

  const landmarks = [...draft.landmarks].sort(
    (a, b) => a.distanceMeters - b.distanceMeters,
  );

  const achievements = [];
  for (const achievement of draft.achievements ?? []) {
    let imagePath = null;
    if (achievement.achievementId) {
      // Existing catalog definition: reference it, never duplicate it.
      imagePath = achievement.image?.path ?? null;
    } else if (achievement.image?.kind === 'local') {
      const uploaded = await uploadAchievementArtwork(
        achievement.image.asset,
        achievement.id,
      );
      imagePath = uploaded.path;
    } else if (achievement.image?.kind === 'remote') {
      imagePath = achievement.image.path ?? null;
    }

    achievements.push({
      draft_id: achievement.id,
      achievement_id: achievement.achievementId ?? null,
      name: achievement.name,
      description: achievement.description ?? '',
      image_path: imagePath,
      exp_reward: achievement.expReward ?? 0,
      trigger_type: achievement.triggerType,
      trigger_amount: achievement.triggerAmount ?? null,
      landmark_draft_id:
        achievement.triggerType === 'reach_landmark'
          ? (achievement.landmarkId ?? null)
          : null,
      landmark_id:
        achievement.triggerType === 'reach_landmark'
          ? (achievement.landmarkId ?? null)
          : null,
    });
  }

  const { data, error } = await supabase.rpc('create_official_route', {
    p_title: title,
    p_description: description ?? '',
    p_geometry: draft.geometry,
    p_bounds: draft.bounds,
    p_distance_meters: Math.round(draft.lengthMeters),
    p_landmarks: landmarks.map((landmark) => ({
      draft_id: landmark.id,
      name: landmark.name,
      description: landmark.description ?? '',
      longitude: landmark.longitude,
      latitude: landmark.latitude,
      distance_meters: Math.round(landmark.distanceMeters),
      percent: landmark.percent,
    })),
    p_achievements: achievements,
  });

  if (error) {
    const missingFunction =
      /create_official_route|function.*does not exist|schema cache|achievements/i.test(
        error.message ?? '',
      );
    throw new Error(
      missingFunction
        ? 'The official-routes database setup has not been run yet. Run supabase/migrations/0009_official_routes.sql and then supabase/migrations/0010_achievements.sql in the Supabase SQL Editor, then try again.'
        : error.message,
    );
  }

  return data; // New official route id (uuid).
}
