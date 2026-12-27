import { supabase } from '../../lib/supabase';

const AVATAR_BUCKET = 'avatars';
const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(base64) {
  const clean = String(base64 ?? '').replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let index = 0;

  for (let i = 0; i < clean.length; i += 1) {
    const value = BASE64_CHARS.indexOf(clean[i]);

    if (value === -1) {
      continue;
    }

    buffer = (buffer << 6) | value;
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      bytes[index] = (buffer >> bits) & 0xff;
      index += 1;
    }
  }

  return bytes.slice(0, index);
}

export function extensionFor(mimeType = 'image/jpeg') {
  if (mimeType.includes('png')) {
    return 'png';
  }

  if (mimeType.includes('webp')) {
    return 'webp';
  }

  if (mimeType.includes('gif')) {
    return 'gif';
  }

  return 'jpg';
}

/**
 * Uploads a picked image to the public avatars bucket and returns its URL.
 * The profile keeps only the URL, never the image bytes.
 */
export async function uploadAvatar(userId, asset) {
  if (!supabase) {
    throw new Error('Avatar uploads are unavailable until Supabase is configured.');
  }

  if (!userId) {
    throw new Error('Sign in to add an avatar.');
  }

  if (!asset?.base64) {
    throw new Error('Could not read the selected image.');
  }

  const mimeType = asset.mimeType || 'image/jpeg';
  const path = `${userId}/avatar-${Date.now()}.${extensionFor(mimeType)}`;
  const bytes = base64ToBytes(asset.base64);

  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, bytes.buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) {
    if (/bucket not found/i.test(error.message)) {
      throw new Error(
        'Avatar storage is not set up in Supabase. Run supabase/migrations/0006_avatar_storage.sql in the same project as EXPO_PUBLIC_SUPABASE_URL.',
      );
    }

    throw new Error(error.message);
  }

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);

  if (!data?.publicUrl) {
    throw new Error('Could not create an avatar URL.');
  }

  return data.publicUrl;
}
