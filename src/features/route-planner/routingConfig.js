/**
 * Routing provider selection.
 *
 * ORS is the intended primary provider. Set
 * EXPO_PUBLIC_ROUTING_PROVIDER=valhalla to force the legacy provider while
 * the ORS Edge Function is being rolled out.
 */
export const PRIMARY_ROUTING_PROVIDER =
  process.env.EXPO_PUBLIC_ROUTING_PROVIDER === 'valhalla' ? 'valhalla' : 'ors';

export const FALLBACK_ROUTING_PROVIDER = 'valhalla';
