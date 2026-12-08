/**
 * Centralized access to public app configuration.
 *
 * Only EXPO_PUBLIC_ variables belong here: Expo inlines them into the
 * client bundle, so they are public. Private secrets must stay on the
 * server and must never be read from this module.
 */
function readPublicEnv(name, fallback = '') {
  const value = process.env[name];
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

export const env = Object.freeze({
  appEnv: readPublicEnv('EXPO_PUBLIC_APP_ENV', 'development'),
  apiUrl: readPublicEnv('EXPO_PUBLIC_API_URL'),
});
